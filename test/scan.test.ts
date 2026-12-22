import assert from "node:assert/strict";
import { test } from "node:test";
import { reasonFor } from "../lib/analysis.ts";
import { judge } from "../lib/scan.ts";

const google = { isMalicious: false, threatTypes: [] };
const failed = { ...google, error: "Check failed" };
const flags = (positives: number) => ({ positives, total: 93 });
const noAnswer = { positives: 0, total: 0, error: "Check failed" };
const verdict = (...answers: [Parameters<typeof judge>[1], Parameters<typeof judge>[2]]) =>
  judge("http://a.com/", ...answers).verdict;

test("judge needs two VirusTotal flags to call a link suspicious", () => {
  assert.deepEqual(
    [0, 1, 2, 5, 6].map((n) => verdict(google, flags(n))),
    ["Safe", "Safe", "Suspicious", "Suspicious", "Malicious"],
  );
  assert.equal(verdict({ ...google, isMalicious: true }, flags(0)), "Malicious");
});

test("judge gives no verdict when nothing checked the link", () => {
  assert.equal(verdict(failed, noAnswer), "Unknown");
  assert.equal(verdict(failed, flags(0)), "Safe");
  assert.equal(verdict(google, noAnswer), "Safe");
  assert.equal(verdict(failed, null), "Unknown");
});

test("reasonFor never credits a source that didn't answer", () => {
  assert.match(reasonFor(judge("a", failed, null)), /Google didn’t answer/);
  assert.match(reasonFor(judge("a", google, flags(1))), /^1 of 93 .* false alarm$/);
});
