import type { Db } from "mongodb";
import { NextResponse } from "next/server";

export const RATE_LIMIT_COLLECTION = "rate_limits";

interface Counter {
  _id: string;
  count: number;
  expiresAt: Date;
}

function clientIp(request: Request): string {
  const header = process.env.VERCEL ? "x-real-ip" : "cf-connecting-ip";
  return request.headers.get(header) || "unknown";
}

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

const LIVE_SCANS_PER_DAY = 100;

export const overLiveScanLimit = (db: Db, request: Request): Promise<NextResponse | null> =>
  overLimit(db, request, "live-scan", LIVE_SCANS_PER_DAY, 24 * 60 * 60);
