import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { jobsNeedingFollowUp } from "./follow-up";

const now = new Date("2026-10-30T12:00:00Z");
const job = (id: string, status: string, date: string) => ({ id, status, applied_date: date, updated_at: date, company: "X", role: "Y" });

describe("jobsNeedingFollowUp", () => {
  test("flags Applied jobs 7+ days old", () => {
    assert.equal(jobsNeedingFollowUp([job("a", "Applied", "2026-10-23T00:00:00Z")], now).length, 1);
  });
  test("ignores jobs under 7 days", () => {
    assert.equal(jobsNeedingFollowUp([job("a", "Applied", "2026-10-25T00:00:00Z")], now).length, 0);
  });
  test("ignores rejected or interview stages", () => {
    assert.equal(jobsNeedingFollowUp([job("a", "Rejected — Direct", "2026-09-01"), job("b", "Interview R1", "2026-09-01")], now).length, 0);
  });
  test("hides snoozed jobs", () => {
    assert.equal(jobsNeedingFollowUp([job("a", "Applied", "2026-09-01")], now, { a: now.getTime() + 1000 }).length, 0);
  });
});
