import { NextResponse } from "next/server";
import type { MongoClient } from "mongodb";
import { connectToMongo } from "@/lib/mongodb";
import { checkGoogleSafeBrowsing } from "@/lib/googleSafeBrowsing";
import { checkVirusTotal } from "@/lib/virusTotal";
import { blocklistEntries, linkKey, parseLink } from "@/lib/links";
import { overLimit } from "@/lib/rateLimit";

const DB_NAME = process.env.DB_NAME || "phishdetect";
const CACHE_COLLECTION = "url_analysis_cache";
const SUBMISSIONS_COLLECTION = "user_submissions";
const BLOCKLIST_COLLECTION = "source_blocklists";
const BLOCKED_LINKS_COLLECTION = "blocked_links";
const CACHE_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours
// Raise this when the verdict rules change, so older saved results aren't reused
const CACHE_VERSION = 3;

// Per visitor. The daily limit covers only scans that use the Google and
// VirusTotal quotas, which every visitor shares.
const SCANS_PER_MINUTE = 20;
const LIVE_SCANS_PER_DAY = 100;


export async function POST(request: Request) {
  let mongoClient: MongoClient | undefined;
  try {
    const body = await request.json();

    if (!body?.url || typeof body.url !== "string") {
      return NextResponse.json(
        { error: "URL is required and must be a string." },
        { status: 400 },
      );
    }

    const link = parseLink(body.url);
    if (!link) {
      return NextResponse.json(
        { error: "That doesn't look like a web address." },
        { status: 400 },
      );
    }
    const url = link.href;

    mongoClient = await connectToMongo();
    const db = mongoClient.db(DB_NAME);

    const tooManyScans = await overLimit(db, request, "scan", SCANS_PER_MINUTE, 60);
    if (tooManyScans) return tooManyScans;

    // --- 1. Check Internal Intelligence First ---

    // Check #1: User-submitted URLs, only once someone has reviewed them.
    // Anyone can send a report, so an unreviewed one must not affect the verdict.
    const userSubmission = await db
      .collection(SUBMISSIONS_COLLECTION)
      .findOne({ url, status: "confirmed" });
    if (userSubmission) {
      console.log(`Malicious URL identified from user submissions: ${url}`);
      return NextResponse.json({
        url,
        verdict: "Malicious",
        source: "User Submission",
        scannedAt: new Date().toISOString(),
        report: {
          internalBlock: { isMalicious: true, source: "User Submission" },
        },
      });
    }

    // Check #2: Curated source blocklists, by domain and by exact link
    const [blockedDomain, blockedLink] = await Promise.all([
      db
        .collection(BLOCKLIST_COLLECTION)
        .findOne({ domain: { $in: blocklistEntries(link) } }),
      db.collection(BLOCKED_LINKS_COLLECTION).findOne({ link: linkKey(link) }),
    ]);
    const blocked = blockedDomain ?? blockedLink;
    if (blocked) {
      // Handle both legacy structure (source as string) and new structure (sources as array)
      const sources = Array.isArray(blocked.sources)
        ? blocked.sources
        : [blocked.source || "Unknown"];
      const source = `Blocklist (${sources.join(", ")})`;

      console.log(`Malicious URL identified from source blocklist: ${url}`);
      return NextResponse.json({
        url,
        verdict: "Malicious",
        source,
        scannedAt: new Date().toISOString(),
        report: { internalBlock: { isMalicious: true, source } },
      });
    }

    // --- 2. Check for a fresh, cached result from external APIs ---
    const cacheCollection = db.collection(CACHE_COLLECTION);
    const cachedData = await cacheCollection.findOne({ url, version: CACHE_VERSION });
    if (cachedData) {
      const isCacheFresh =
        new Date().getTime() -
          new Date(cachedData.last_scanned_at as Date).getTime() <
        CACHE_DURATION_MS;
      if (isCacheFresh) {
        console.log(`Returning fresh cached result for: ${url}`);
        return NextResponse.json({
          ...(cachedData.full_report as object),
          source: "cache",
        });
      }
    }

    const tooManyLiveScans = await overLimit(
      db,
      request,
      "live-scan",
      LIVE_SCANS_PER_DAY,
      24 * 60 * 60,
    );
    if (tooManyLiveScans) return tooManyLiveScans;

    console.log(`Performing live analysis for: ${url}`);

    // --- 3. Perform Live Analysis (Cache Miss) ---
    const [googleResult, virusTotalResult] = await Promise.allSettled([
      checkGoogleSafeBrowsing(url),
      checkVirusTotal(url),
    ]);

    const googleReport =
      googleResult.status === "fulfilled"
        ? googleResult.value
        : { isMalicious: false, threatTypes: [], error: "Check failed" };
    const virusTotalReport =
      virusTotalResult.status === "fulfilled"
        ? virusTotalResult.value
        : { positives: 0, total: 0, error: "Check failed" };
    const googleFailed = !!googleReport.error;
    const virusTotalFailed = !!virusTotalReport?.error;

    // --- 4. Aggregate Results for a Final Verdict ---
    let finalVerdict = "Safe";
    if (googleReport.isMalicious || (virusTotalReport && virusTotalReport.positives > 5)) {
      finalVerdict = "Malicious";
    } else if (virusTotalReport && virusTotalReport.positives > 1) {
      // One flag alone is usually a false alarm, so it takes two
      finalVerdict = "Suspicious";
    } else if (googleFailed && virusTotalFailed) {
      // Nothing checked the link, so it can't be called safe
      finalVerdict = "Unknown";
    }

    const report = {
      googleSafeBrowsing: googleReport,
      virusTotal: virusTotalReport,
    };

    const responsePayload = {
      url,
      verdict: finalVerdict,
      source: "live" as const,
      scannedAt: new Date().toISOString(),
      report,
    };

    // --- 5. Cache the result, unless a check failed and should be retried ---
    if (!googleFailed && !virusTotalFailed) {
      await cacheCollection.updateOne(
        { url },
        {
          $set: {
            version: CACHE_VERSION,
            full_report: responsePayload,
            last_scanned_at: new Date(responsePayload.scannedAt),
          },
        },
        { upsert: true },
      );
      console.log(`Successfully cached result for: ${url}`);
    }

    // --- 6. Return the live analysis result ---
    return NextResponse.json(responsePayload);
  } catch (error) {
    console.error("Error in analyze endpoint:", error);
    return NextResponse.json(
      { error: "An internal server error occurred." },
      { status: 500 },
    );
  } finally {
    await mongoClient?.close();
  }
}
