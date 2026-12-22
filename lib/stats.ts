import type { Db } from "mongodb";
import { toneOf } from "./analysis.ts";

const STATS_COLLECTION = "scan_stats";

export interface DayTotals {
  _id: string;
  safe?: number;
  suspicious?: number;
  malicious?: number;
  idle?: number;
}

export interface Day {
  date: string;
  checked: number;
  flagged: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const dateKey = (time: number) => new Date(time).toISOString().slice(0, 10);

export async function countVerdicts(db: Db, verdicts: string[]): Promise<void> {
  const counts: Record<string, number> = {};
  for (const verdict of verdicts) {
    const tone = toneOf(verdict);
    counts[tone] = (counts[tone] ?? 0) + 1;
  }
  if (verdicts.length === 0) return;

  try {
    await db
      .collection<DayTotals>(STATS_COLLECTION)
      .updateOne({ _id: dateKey(Date.now()) }, { $inc: counts }, { upsert: true });
  } catch (error) {
    console.error("Could not count a scan:", error);
  }
}

export const readTotals = (db: Db): Promise<DayTotals[]> =>
  db.collection<DayTotals>(STATS_COLLECTION).find().sort({ _id: 1 }).toArray();

export function recentDays(totals: DayTotals[], limit: number, now = Date.now()): Day[] {
  if (totals.length === 0) return [];
  const byDate = new Map(totals.map((day) => [day._id, day]));
  return Array.from({ length: limit }, (_, i) => dateKey(now - (limit - 1 - i) * DAY_MS))
    .filter((date) => date >= totals[0]._id)
    .map((date) => {
      const { safe = 0, suspicious = 0, malicious = 0, idle = 0 } = byDate.get(date) ?? {};
      return { date, checked: safe + suspicious + malicious + idle, flagged: suspicious + malicious };
    });
}
