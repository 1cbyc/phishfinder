import { NextResponse, NextRequest } from 'next/server';
import clientPromise from '@/lib/mongodb';
import axios from 'axios';

const DB_NAME = process.env.DB_NAME || 'phishdetect';
const COLLECTION_NAME = 'source_blocklists';

const blocklistSources = [
  {
    name: 'MetaMask',
    url: 'https://raw.githubusercontent.com/MetaMask/eth-phishing-detect/main/src/hosts.json',
    parser: (data: any[]): string[] => data,
  },
  {
    name: 'PhishFort',
    url: 'https://raw.githubusercontent.com/phishfort/phishfort-lists/master/blacklists/domains.json',
    parser: (data: any[]): string[] => data,
  },
];

export async function GET(request: NextRequest) {
  const vercelCron = request.headers.get('x-vercel-signature');
  const authHeader = request.headers.get('authorization');
  
  const isVercelCron = !!vercelCron;
  const isValidAuth = authHeader === `Bearer ${process.env.CRON_SECRET}`;
  
  if (!isVercelCron && !isValidAuth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const mongoClient = await clientPromise;
    const db = mongoClient.db(DB_NAME);
    const collection = db.collection(COLLECTION_NAME);

    let totalDomainsAdded = 0;
    const summary = [];

    for (const source of blocklistSources) {
      try {
        console.log(`Fetching blocklist from ${source.name}...`);
        const response = await axios.get<any[]>(source.url, {
          timeout: 10000,
        });
        const domains = source.parser(response.data);

        if (!Array.isArray(domains) || domains.length === 0) {
          console.warn(`No domains found or invalid format for source: ${source.name}`);
          continue;
        }

        const bulkOps = domains.map(domain => ({
          updateOne: {
            filter: { domain: domain },
            update: {
              $setOnInsert: {
                domain: domain,
                createdAt: new Date(),
              },
              $addToSet: {
                sources: source.name,
              },
              $set: {
                updatedAt: new Date(),
              },
            },
            upsert: true,
          },
        }));

        const result = await collection.bulkWrite(bulkOps);
        const domainsAdded = result.upsertedCount;
        totalDomainsAdded += domainsAdded;

        const sourceSummary = {
            source: source.name,
            domains_found: domains.length,
            new_domains_added: domainsAdded,
        };
        summary.push(sourceSummary);
        console.log(`Finished processing ${source.name}. Added ${domainsAdded} new domains.`);
      } catch (error) {
        console.error(`Failed to process source ${source.name}:`, error);
        summary.push({
            source: source.name,
            error: 'Failed to fetch or process list.'
        });
      }
    }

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
  }
}
