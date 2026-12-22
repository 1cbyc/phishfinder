import type { Db } from "mongodb";
import type { AnalysisResult } from "./analysis.ts";
import { blocklistEntries, linkKey } from "./links.ts";

const CACHE_COLLECTION = "url_analysis_cache";
const SUBMISSIONS_COLLECTION = "user_submissions";
const BLOCKLIST_COLLECTION = "source_blocklists";
const BLOCKED_LINKS_COLLECTION = "blocked_links";
const CACHE_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours
// Raise this when the verdict rules change, so older saved results aren't reused
const CACHE_VERSION = 3;

function onRecord(url: string, source: string): AnalysisResult {
  return {
    url,
    verdict: "Malicious",
    source,
    scannedAt: new Date().toISOString(),
    report: { internalBlock: { isMalicious: true, source } },
  };
}

/**
 * Answers what it can from the database alone: reviewed reports, then the
 * blocklists, then results saved in the last 24 hours. Links missing from the
 * returned map still need a live check. Keys are the links' `href`.
 */
export async function findKnownResults(db: Db, links: URL[]): Promise<Map<string, AnalysisResult>> {
  const urls = links.map((link) => link.href);
  const entries = new Map(links.map((link) => [link.href, blocklistEntries(link)]));

  const [reports, blockedDomains, blockedLinks, cached] = await Promise.all([
    // Anyone can send a report, so an unreviewed one must not affect the verdict.
    db
      .collection(SUBMISSIONS_COLLECTION)
      .find({ url: { $in: urls }, status: "confirmed" })
      .toArray(),
    db
      .collection(BLOCKLIST_COLLECTION)
      .find({ domain: { $in: [...new Set([...entries.values()].flat())] } })
      .toArray(),
    db
      .collection(BLOCKED_LINKS_COLLECTION)
      .find({ link: { $in: links.map(linkKey) } })
      .toArray(),
    db
      .collection(CACHE_COLLECTION)
      .find({
        url: { $in: urls },
        version: CACHE_VERSION,
        last_scanned_at: { $gt: new Date(Date.now() - CACHE_DURATION_MS) },
      })
      .toArray(),
  ]);

  const reported = new Set(reports.map((doc) => doc.url));
  const byDomain = new Map(blockedDomains.map((doc) => [doc.domain, doc]));
  const byLink = new Map(blockedLinks.map((doc) => [doc.link, doc]));
  const byUrl = new Map(cached.map((doc) => [doc.url, doc.full_report as AnalysisResult]));

  const known = new Map<string, AnalysisResult>();
  for (const link of links) {
    const url = link.href;
    if (reported.has(url)) {
      known.set(url, onRecord(url, "User Submission"));
      continue;
    }

    const listedAs = entries.get(url)?.find((entry) => byDomain.has(entry));
    const blocked = listedAs ? byDomain.get(listedAs) : byLink.get(linkKey(link));
    if (blocked) {
      // Handle both legacy structure (source as string) and new structure (sources as array)
      const sources = Array.isArray(blocked.sources) ? blocked.sources : [blocked.source || "Unknown"];
      known.set(url, onRecord(url, `Blocklist (${sources.join(", ")})`));
      continue;
    }

    const saved = byUrl.get(url);
    if (saved) known.set(url, { ...saved, source: "cache" });
  }
  return known;
}

/** Turns the answers from Google and VirusTotal into one result. */
export function judge(
  url: string,
  google: NonNullable<AnalysisResult["report"]["googleSafeBrowsing"]>,
  virusTotal: NonNullable<AnalysisResult["report"]["virusTotal"]> | null,
): AnalysisResult {
  const positives = virusTotal?.positives ?? 0;
  let verdict = "Safe";
  if (google.isMalicious || positives > 5) {
    verdict = "Malicious";
  } else if (positives > 1) {
    // One flag alone is usually a false alarm, so it takes two
    verdict = "Suspicious";
  } else if (google.error && !virusTotal?.total) {
    // Google didn't answer and VirusTotal has nothing on the link, so it can't be called safe
    verdict = "Unknown";
  }

  return {
    url,
    verdict,
    source: "live",
    scannedAt: new Date().toISOString(),
    report: { googleSafeBrowsing: google, virusTotal },
  };
}

/** Saves a result for 24 hours, unless a check failed and should be retried. */
export async function saveResult(db: Db, result: AnalysisResult): Promise<void> {
  const { googleSafeBrowsing, virusTotal } = result.report;
  if (googleSafeBrowsing?.error || virusTotal?.error) return;

  await db.collection(CACHE_COLLECTION).updateOne(
    { url: result.url },
    {
      $set: {
        version: CACHE_VERSION,
        full_report: result,
        last_scanned_at: new Date(result.scannedAt),
      },
    },
    { upsert: true },
  );
}
