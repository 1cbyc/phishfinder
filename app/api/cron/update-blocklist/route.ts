import { NextResponse, NextRequest } from 'next/server';
import type { Collection, MongoClient } from 'mongodb';
import { connectToMongo } from '@/lib/mongodb';
import { isPageOnSharedHost, isSharedHost, linkKey, normalizeDomain, parseLink } from '@/lib/links';
import { RATE_LIMIT_COLLECTION } from '@/lib/rateLimit';
import axios from 'axios';

const DB_NAME = process.env.DB_NAME || 'phishdetect';
const COLLECTION_NAME = 'source_blocklists';
const LINKS_COLLECTION_NAME = 'blocked_links';
const BULK_WRITE_SIZE = 2000;
const LINK_LIFETIME_SECONDS = 90 * 24 * 60 * 60;

interface BlocklistSource {
  name: string;
  url: string;
  parser: (data: any) => string[];
  /** Phishing links on shared hosts, which can't be blocked by domain. */
  links?: (data: any) => string[];
}

const parseLinkFeed = (data: any): URL[] =>
  typeof data === 'string'
    ? data.split('\n').map(line => parseLink(line)).filter((url): url is URL => url !== null)
    : [];

const blocklistSources: BlocklistSource[] = [
  {
    name: 'MetaMask',
    url: 'https://raw.githubusercontent.com/MetaMask/eth-phishing-detect/main/src/config.json',
    parser: (data: any): string[] => {
      if (!data) return [];
      let domains: string[] = [];
      
      if (Array.isArray(data)) {
        domains = data.map(d => typeof d === 'string' ? d : String(d));
      } else if (typeof data === 'object') {
        // Only `blacklist` holds phishing domains. `whitelist`, `fuzzylist` and
        // `toleratedOrigins` are legitimate sites, so they must never be imported.
        if (data.blacklist && Array.isArray(data.blacklist)) {
          domains = data.blacklist;
        }
      }
      
      return [...new Set(domains.map(d => normalizeDomain(d)))].filter(d => d.length > 0);
    },
  },
  {
    name: 'PhishFort',
    url: 'https://raw.githubusercontent.com/phishfort/phishfort-lists/master/blacklists/domains.json',
    parser: (data: any[]): string[] => {
      if (!Array.isArray(data)) return [];
      return data.map(d => typeof d === 'string' ? normalizeDomain(d) : normalizeDomain(String(d)));
    },
  },
  {
    name: 'URLHaus',
    url: 'https://urlhaus.abuse.ch/downloads/hostfile/',
    parser: (data: string): string[] => {
      if (typeof data !== 'string') return [];
      const lines = data.split('\n');
      const domains: string[] = [];
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#') && trimmed.includes(' ')) {
          const parts = trimmed.split(/\s+/);
          if (parts.length >= 2) {
            const domain = parts[1].trim();
            if (domain) {
              domains.push(normalizeDomain(domain));
            }
          }
        }
      }
      return domains.filter(d => d.length > 0);
    },
  },
  {
    name: 'OpenPhish',
    url: 'https://openphish.com/feed.txt',
    parser: data =>
      parseLinkFeed(data)
        .filter(url => !isSharedHost(url.hostname))
        .map(url => normalizeDomain(url.hostname)),
    links: data => parseLinkFeed(data).filter(isPageOnSharedHost).map(linkKey),
  },
];

/** Adds or refreshes entries in batches, and returns how many were new. */
async function addEntries(
  collection: Collection,
  field: 'domain' | 'link',
  values: string[],
  source: string,
): Promise<number> {
  let added = 0;
  for (let i = 0; i < values.length; i += BULK_WRITE_SIZE) {
    const now = new Date();
    const result = await collection.bulkWrite(
      values.slice(i, i + BULK_WRITE_SIZE).map(value => ({
        updateOne: {
          filter: { [field]: value },
          update: {
            $setOnInsert: { createdAt: now },
            $addToSet: { sources: source },
            $set: { updatedAt: now },
          },
          upsert: true,
        },
      })),
      { ordered: false },
    );
    added += result.upsertedCount;
  }
  return added;
}

export async function GET(request: NextRequest) {
  let mongoClient: MongoClient | undefined;
  // 1. Security check: the scheduled handler in custom-worker.ts sends CRON_SECRET
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    mongoClient = await connectToMongo();
    const db = mongoClient.db(DB_NAME);
    const collection = db.collection(COLLECTION_NAME);

    // Lets MongoDB delete rate limit counters once their window has passed
    await db
      .collection(RATE_LIMIT_COLLECTION)
      .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await db.collection(LINKS_COLLECTION_NAME).createIndex({ link: 1 }, { unique: true });
    // OpenPhish only lists recent links, so forget one that hasn't been listed for a while
    await db
      .collection(LINKS_COLLECTION_NAME)
      .createIndex({ updatedAt: 1 }, { expireAfterSeconds: LINK_LIFETIME_SECONDS });

    let totalDomainsAdded = 0;
    const summary = [];

    // 2. Fetch and process each blocklist source one at a time, which
    // keeps memory within a Worker's 128 MB
    for (const source of blocklistSources) {
      try {
        console.log(`Fetching blocklist from ${source.name}...`);
        const response = await axios.get(source.url, {
          timeout: 10000,
          headers: {
            'User-Agent': 'PhishFinder/1.0',
          },
          validateStatus: (status) => status < 500,
        });
        const links = [...new Set(source.links?.(response.data) ?? [])];
        await addEntries(db.collection(LINKS_COLLECTION_NAME), 'link', links, source.name);

        const domains = source.parser(response.data);

        if (!Array.isArray(domains) || domains.length === 0) {
          console.warn(`No domains found or invalid format for source: ${source.name}`);
          summary.push({
            source: source.name,
            domains_found: 0,
            new_domains_added: 0,
            links_found: links.length,
            ...(links.length === 0 && { warning: 'No valid domains parsed' }),
          });
          continue;
        }

        const uniqueDomains = [...new Set(domains)].filter(d => d && d.length > 0);

        // 3. Write to the database in batches
        const domainsAdded = await addEntries(collection, 'domain', uniqueDomains, source.name);
        totalDomainsAdded += domainsAdded;

        console.log(`Finished processing ${source.name}. Found ${uniqueDomains.length} domains, added ${domainsAdded} new ones.`);

        summary.push({
          source: source.name,
          domains_found: uniqueDomains.length,
          new_domains_added: domainsAdded,
          total_processed: uniqueDomains.length,
          links_found: links.length,
        });
      } catch (error: any) {
        console.error(`Failed to process source ${source.name}:`, error.message);
        summary.push({
          source: source.name,
          error: error.message || 'Failed to fetch or process list.',
        });
      }
    }

    // 4. Return a summary of the operation
    return NextResponse.json({
      message: `Blocklist update complete. Total new domains added: ${totalDomainsAdded}.`,
      summary,
    });

  } catch (error) {
    console.error("Error in cron/update-blocklist endpoint:", error);
    return NextResponse.json(
      { error: "An internal server error occurred." },
      { status: 500 },
    );
  } finally {
    await mongoClient?.close();
  }
}
