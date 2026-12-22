import type { Db } from "mongodb";
import { NextResponse } from "next/server";

export const RATE_LIMIT_COLLECTION = "rate_limits";

interface Counter {
  _id: string;
  count: number;
  expiresAt: Date;
}

/** Cloudflare sets cf-connecting-ip itself; the fallback is for other hosts. */
function clientIp(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown"
  );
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
