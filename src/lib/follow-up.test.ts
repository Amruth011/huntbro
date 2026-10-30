import { describe, it, expect } from "bun:test";
import { jobsNeedingFollowUp } from "./follow-up";

const now = new Date("2026-10-30T12:00:00Z");
const job = (id: string, status: string, date: string) => ({ id, status, applied_date: date, updated_at: date, company: "X", role: "Y" });

describe("jobsNeedingFollowUp", () => {
  it("flags Applied jobs 7+ days old", () => {
    expect(jobsNeedingFollowUp([job("a", "Applied", "2026-10-23T00:00:00Z")], now)).toHaveLength(1);
  });
  it("ignores jobs under 7 days", () => {
    expect(jobsNeedingFollowUp([job("a", "Applied", "2026-10-25T00:00:00Z")], now)).toHaveLength(0);
  });
  it("ignores rejected or interview stages", () => {
    expect(jobsNeedingFollowUp([job("a", "Rejected — Direct", "2026-09-01"), job("b", "Interview R1", "2026-09-01")], now)).toHaveLength(0);
  });
  it("hides snoozed jobs", () => {
    expect(jobsNeedingFollowUp([job("a", "Applied", "2026-09-01")], now, { a: now.getTime() + 1000 })).toHaveLength(0);
  });
});
