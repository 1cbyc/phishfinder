import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import type { AnalysisResult } from "../lib/analysis.ts";
import { clearHistory, MAX_HISTORY, readHistory, removeFromHistory, saveToHistory } from "../lib/history.ts";
import { findLinks } from "../lib/linkList.ts";
import { recentDays } from "../lib/stats.ts";

const urls = (text: string) => findLinks(text).map((link) => link.url);

test("findLinks picks links out of a message", () => {
  assert.deepEqual(
    urls("Hi, your parcel (ref. 12) is held. Pay at https://evil.com/pay?a=1,2. Or see www.post.co.uk/x!"),
    ["https://evil.com/pay?a=1,2", "http://www.post.co.uk/x"],
  );
  assert.deepEqual(urls("Dear Sir,\ne.g. invoice.pdf from me@evil.com at 10.30, v1.2"), []);
});

test("findLinks reads lists and drops repeats", () => {
  assert.deepEqual(urls("a.com,b.com\nhttps://c.com/1,https://c.com/2\n<https://a.dev> a.com"), [
    "http://a.com",
    "http://b.com",
    "https://c.com/1",
    "https://c.com/2",
    "https://a.dev",
  ]);
  assert.deepEqual(urls("a.com http://a.com/ http://a.com/#top"), ["http://a.com"]);
  assert.deepEqual(urls("192.168.0.1/login or http://[::1] or (http://[::1]/x)"), [
    "http://192.168.0.1/login",
    "http://[::1]",
    "http://[::1]/x",
  ]);
});

test("findLinks reads the address of a Markdown link", () => {
  assert.deepEqual(urls("See [your bank](https://evil.com/path) or [b.com](https://c.com)."), [
    "https://evil.com/path",
    "http://b.com",
    "https://c.com",
  ]);
});

const stored = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => stored.set(key, value),
  removeItem: (key: string) => stored.delete(key),
};
const result = (url: string, verdict = "Safe"): AnalysisResult => ({
  url,
  verdict,
  source: "live",
  scannedAt: "2026-12-22T00:00:00.000Z",
  report: {},
});
const saved = () => readHistory().map((entry) => entry.result.url);

beforeEach(() => stored.clear());

test("history keeps the newest check of each link, up to a limit", () => {
  saveToHistory([result("a"), result("b")]);
  saveToHistory([result("b", "Malicious")]);
  assert.deepEqual(saved(), ["b", "a"]);
  assert.equal(readHistory()[0].result.verdict, "Malicious");

  saveToHistory(Array.from({ length: MAX_HISTORY }, (_, i) => result(`n${i}`)));
  assert.equal(saved().length, MAX_HISTORY);
  assert.ok(!saved().includes("a"));
});

test("history can be removed, and survives damaged storage", () => {
  saveToHistory([result("a"), result("b")]);
  removeFromHistory("a");
  assert.deepEqual(saved(), ["b"]);
  clearHistory();
  assert.equal(stored.size, 0);

  stored.set("phishfinder.history", '[{"checkedAt":"x"},null,3]');
  assert.deepEqual(saved(), []);
  stored.set("phishfinder.history", "{oops");
  assert.deepEqual(saved(), []);
});

test("recentDays fills quiet days and starts at the first count", () => {
  const now = Date.parse("2026-12-24T10:00:00Z");
  const totals = [{ _id: "2026-12-22", safe: 3, malicious: 1 }, { _id: "2026-12-24", suspicious: 2, idle: 1 }];
  assert.deepEqual(recentDays(totals, 30, now), [
    { date: "2026-12-22", checked: 4, flagged: 1 },
    { date: "2026-12-23", checked: 0, flagged: 0 },
    { date: "2026-12-24", checked: 3, flagged: 2 },
  ]);
  assert.equal(recentDays(totals, 2, now).length, 2);
  assert.deepEqual(recentDays([], 30, now), []);
});
