import { NextResponse } from "next/server";
import type { MongoClient } from "mongodb";
import { NOT_ASKED, type BatchItem } from "@/lib/analysis";
import { MAX_BATCH } from "@/lib/linkList";
import { connectToMongo } from "@/lib/mongodb";
import { checkGoogleSafeBrowsing } from "@/lib/googleSafeBrowsing";
import { parseLink } from "@/lib/links";
import { overLimit, overLiveScanLimit } from "@/lib/rateLimit";
import { findKnownResults, judge } from "@/lib/scan";
import { countVerdicts } from "@/lib/stats";

const DB_NAME = process.env.DB_NAME || "phishdetect";
const BATCHES_PER_MINUTE = 5; // per visitor

/**
 * Checks many links with a few database lookups and one Google request.
 * VirusTotal is left out: its free quota is 4 links a minute for the whole
 * site, so one batch would use it up for everyone. Such results carry an
 * `error` on `virusTotal` and aren't cached.
 */
export async function POST(request: Request) {
  let mongoClient: MongoClient | undefined;
  try {
    const body = await request.json().catch(() => null);
    const inputs: unknown = body?.urls;
    if (
      !Array.isArray(inputs) ||
      inputs.length === 0 ||
      inputs.length > MAX_BATCH ||
      !inputs.every((input) => typeof input === "string")
    ) {
      return NextResponse.json(
        { error: `Send "urls" as a list of 1 to ${MAX_BATCH} links.` },
        { status: 400 },
      );
    }

    const parsed = (inputs as string[]).map(parseLink);
    const links = [...new Map(parsed.flatMap((link) => (link ? [[link.href, link]] : []))).values()];

    mongoClient = await connectToMongo();
    const db = mongoClient.db(DB_NAME);

    const tooMany = await overLimit(db, request, "batch", BATCHES_PER_MINUTE, 60);
    if (tooMany) return tooMany;

    const found = await findKnownResults(db, links);
    const unknown = links.map((link) => link.href).filter((url) => !found.has(url));
    if (unknown.length > 0) {
      const tooManyLiveScans = await overLiveScanLimit(db, request);
      if (tooManyLiveScans) return tooManyLiveScans;

      const google = await checkGoogleSafeBrowsing(unknown);
      unknown.forEach((url, i) =>
        found.set(url, judge(url, google[i], { positives: 0, total: 0, error: NOT_ASKED })),
      );
    }
    // In the order they were sent
    const results: BatchItem[] = parsed.map((link, i) => {
      const result = link && found.get(link.href);
      return result
        ? { input: inputs[i], result }
        : { input: inputs[i], error: "That doesn't look like a web address." };
    });
    await countVerdicts(db, results.flatMap((item) => (item.result ? [item.result.verdict] : [])));
    return NextResponse.json({ results });
  } catch (error) {
    console.error("Error in batch analyze endpoint:", error);
    return NextResponse.json({ error: "An internal server error occurred." }, { status: 500 });
  } finally {
    await mongoClient?.close();
  }
}
