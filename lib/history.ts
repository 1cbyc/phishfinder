import type { AnalysisResult } from "./analysis.ts";

// Checked links are private, so they are kept in this browser and never sent anywhere.
const KEY = "phishfinder.history";
export const MAX_HISTORY = 200;

export interface HistoryEntry {
  /** When this visitor checked it, which can be later than `result.scannedAt`. */
  checkedAt: string;
  result: AnalysisResult;
}

const isEntry = (entry: any): entry is HistoryEntry =>
  typeof entry?.checkedAt === "string" &&
  typeof entry.result?.url === "string" &&
  typeof entry.result.verdict === "string" &&
  typeof entry.result.report === "object" &&
  entry.result.report !== null;

/** Newest first. Empty if the browser blocks storage. */
export function readHistory(): HistoryEntry[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter(isEntry) : [];
  } catch {
    return [];
  }
}

function write(entries: HistoryEntry[]) {
  try {
    if (entries.length) localStorage.setItem(KEY, JSON.stringify(entries));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage is full or blocked. Checking links still works without it.
  }
}

/** Puts new results on top. A link checked before moves up instead of repeating. */
export function saveToHistory(results: AnalysisResult[]) {
  const checkedAt = new Date().toISOString();
  const fresh = results.map((result) => ({ checkedAt, result }));
  const urls = new Set(results.map((result) => result.url));
  const older = readHistory().filter((entry) => !urls.has(entry.result.url));
  write([...fresh, ...older].slice(0, MAX_HISTORY));
}

export const removeFromHistory = (url: string) =>
  write(readHistory().filter((entry) => entry.result.url !== url));

export const clearHistory = () => write([]);
