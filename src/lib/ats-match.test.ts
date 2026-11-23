import { test } from "node:test";
import assert from "node:assert";
import { atsMatch } from "./ats-match.ts";

test("score is share of job keywords found in resume", () => {
  const r = atsMatch("react typescript react", "I know React well");
  assert.strictEqual(r.score, 50);
  assert.deepStrictEqual(r.missing, ["typescript"]);
});
test("empty job description scores 0", () => {
  assert.strictEqual(atsMatch("", "react").score, 0);
});

test("multi-word skills count as one keyword", () => {
  const r = atsMatch("Experience with machine learning and system design", "Built machine learning models");
  assert.ok(r.matched.includes("machine learning"));
  assert.ok(r.missing.includes("system design"));
  assert.ok(!r.matched.includes("machine") && !r.missing.includes("learning"));
});
