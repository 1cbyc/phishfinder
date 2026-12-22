import type { Db } from "mongodb";
import type { AnalysisResult } from "./analysis.ts";
import { blocklistEntries, linkKey } from "./links.ts";

const CACHE_COLLECTION = "url_analysis_cache";
const SUBMISSIONS_COLLECTION = "user_submissions";
const BLOCKLIST_COLLECTION = "source_blocklists";
const BLOCKED_LINKS_COLLECTION = "blocked_links";
const CACHE_DURATION_MS = 24 * 60 * 60 * 1000;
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

export async function findKnownResults(db: Db, links: URL[]): Promise<Map<string, AnalysisResult>> {
  const urls = links.map((link) => link.href);
  const entries = new Map(links.map((link) => [link.href, blocklistEntries(link)]));

  const [reports, blockedDomains, blockedLinks, cached] = await Promise.all([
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
      const sources = Array.isArray(blocked.sources) ? blocked.sources : [blocked.source || "Unknown"];
      known.set(url, onRecord(url, `Blocklist (${sources.join(", ")})`));
      continue;
    }

    const saved = byUrl.get(url);
    if (saved) known.set(url, { ...saved, source: "cache" });
  }
  return known;
}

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
    verdict = "Suspicious";
  } else if (google.error && !virusTotal?.total) {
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
