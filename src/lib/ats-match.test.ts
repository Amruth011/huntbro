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
