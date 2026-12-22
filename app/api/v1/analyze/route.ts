import { NextResponse } from "next/server";
import type { MongoClient } from "mongodb";
import { connectToMongo } from "@/lib/mongodb";
import { checkGoogleSafeBrowsing } from "@/lib/googleSafeBrowsing";
import { checkVirusTotal } from "@/lib/virusTotal";
import { parseLink } from "@/lib/links";
import { overLimit, overLiveScanLimit } from "@/lib/rateLimit";
import { findKnownResults, judge, saveResult } from "@/lib/scan";
import { countVerdicts } from "@/lib/stats";

const DB_NAME = process.env.DB_NAME || "phishdetect";
const SCANS_PER_MINUTE = 20; // per visitor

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

    const known = (await findKnownResults(db, [link])).get(url);
    if (known) {
      await countVerdicts(db, [known.verdict]);
      return NextResponse.json(known);
    }

    const tooManyLiveScans = await overLiveScanLimit(db, request);
    if (tooManyLiveScans) return tooManyLiveScans;

    const [[google], virusTotal] = await Promise.all([
      checkGoogleSafeBrowsing([url]),
      checkVirusTotal(url),
    ]);
    const result = judge(url, google, virusTotal);
    await saveResult(db, result);
    await countVerdicts(db, [result.verdict]);
    return NextResponse.json(result);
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
