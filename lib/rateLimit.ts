import type { Db } from "mongodb";
import { NextResponse } from "next/server";

export const RATE_LIMIT_COLLECTION = "rate_limits";

interface Counter {
  _id: string;
  count: number;
  expiresAt: Date;
}

/**
 * Reads the address from the header that the current host sets itself, because
 * visitors can send any other one. Without it, all requests share one limit.
 */
function clientIp(request: Request): string {
  const header = process.env.VERCEL ? "x-real-ip" : "cf-connecting-ip";
  return request.headers.get(header) || "unknown";
}

/**
 * Counts this request against a per-visitor limit. Returns the response to
 * send when the visitor is over it, or null when the request can go ahead.
 * Old counters are removed by the TTL index that the daily job creates.
 */
export async function overLimit(
  db: Db,
  request: Request,
  name: string,
  limit: number,
  windowSeconds: number,
): Promise<NextResponse | null> {
  const windowMs = windowSeconds * 1000;
  const window = Math.floor(Date.now() / windowMs);
  const expiresAt = new Date((window + 1) * windowMs);

  const counter = await db.collection<Counter>(RATE_LIMIT_COLLECTION).findOneAndUpdate(
    { _id: `${name}:${clientIp(request)}:${window}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
    { upsert: true, returnDocument: "after" },
  );
  if (!counter || counter.count <= limit) return null;

  const retryAfter = Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 1000));
  return NextResponse.json(
    { error: "Too many requests. Please try again later." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}

// Covers only requests that use the Google and VirusTotal quotas, which every
// visitor shares.
const LIVE_SCANS_PER_DAY = 100;

export const overLiveScanLimit = (db: Db, request: Request): Promise<NextResponse | null> =>
  overLimit(db, request, "live-scan", LIVE_SCANS_PER_DAY, 24 * 60 * 60);
