import assert from "node:assert/strict";
import { test } from "node:test";
import type { Job } from "./jobs-shared.ts";
import {
  startOfWeekUTC,
  normalizeGoal,
  jobsAppliedThisWeek,
  weekProgress,
  weekStreak,
  bestApplyWeekday,
  responseRateBySource,
} from "./weekly-goal.ts";

const job = (applied: string, source: string | null = "LinkedIn", status = "Applied"): Job => ({
  id: applied,
  user_id: "u",
  role: "r",
  company: "c",
  location: null,
  job_type: null,
  work_mode: null,
  url: null,
  status,
  applied_date: applied,
  resume_id: null,
  resume_version: null,
  cover_letter_id: null,
  source,
  notes: null,
  category: null,
  level: null,
  ctc_currency: null,
  ctc_fixed: null,
  ctc_variable: null,
  ctc_signing: null,
  ctc_period: null,
  description: null,
  created_at: applied,
  updated_at: applied,
} as unknown as Job);

// Rule: weeks start on Monday 00:00 UTC.
test("startOfWeekUTC returns Monday", () => {
  const wed = new Date("2026-11-04T15:30:00Z");
  const start = startOfWeekUTC(wed);
  assert.equal(start.toISOString(), "2026-11-02T00:00:00.000Z");
  assert.equal(start.getUTCDay(), 1);
});

// Rule: goals are clamped to 1–100.
test("normalizeGoal clamps", () => {
  assert.equal(normalizeGoal(0), 1);
  assert.equal(normalizeGoal(250), 100);
  assert.equal(normalizeGoal(7.6), 8);
  assert.equal(normalizeGoal(NaN), 10);
});

// Rule: only applications inside the current Mon–Sun week count.
test("jobsAppliedThisWeek excludes last week", () => {
  const ref = new Date("2026-11-04T12:00:00Z"); // Wednesday
  const thisWeek = jobsAppliedThisWeek([job("2026-11-03T10:00:00Z"), job("2026-10-28T10:00:00Z")], ref);
  assert.equal(thisWeek.length, 1);
  assert.equal(thisWeek[0]?.applied_date, "2026-11-03T10:00:00Z");
});

// Rule: progress is capped at 100% and marks done at or above goal.
test("weekProgress computes capped pct", () => {
  const ref = new Date("2026-11-04T12:00:00Z");
  const jobs = [job("2026-11-02T09:00:00Z"), job("2026-11-03T09:00:00Z"), job("2026-11-04T09:00:00Z")];
  const p = weekProgress(jobs, 2, ref);
  assert.deepEqual({ applied: p.applied, remaining: p.remaining, pct: p.pct, done: p.done }, { applied: 3, remaining: 0, pct: 100, done: true });
  const p2 = weekProgress(jobs, 5, ref);
  assert.equal(p2.pct, 60);
  assert.equal(p2.remaining, 2);
});

// Rule: streak counts consecutive past weeks that met the goal.
test("weekStreak counts consecutive weeks", () => {
  const ref = new Date("2026-11-04T12:00:00Z"); // week of Nov 2
  const jobs: Job[] = [
    job("2026-11-03T09:00:00Z"), job("2026-11-04T09:00:00Z"), // current week: 2
    job("2026-10-27T09:00:00Z"), job("2026-10-28T09:00:00Z"), // previous week: 2
    job("2026-10-20T09:00:00Z"), // week before: 1 (breaks streak)
  ];
  assert.equal(weekStreak(jobs, 2, ref), 2);
  assert.equal(weekStreak(jobs, 3, ref), 0);
});

// Rule: best weekday ignores the current partial week.
test("bestApplyWeekday picks busiest past weekday or null", () => {
  const ref = new Date("2026-11-04T12:00:00Z");
  // Tuesday Oct 27 has 2, Monday Oct 26 has 1; current-week apps ignored
  const jobs = [job("2026-10-27T09:00:00Z"), job("2026-10-27T18:00:00Z"), job("2026-10-26T09:00:00Z"), job("2026-11-02T09:00:00Z")];
  assert.equal(bestApplyWeekday(jobs, ref), 2); // Tuesday
  assert.equal(bestApplyWeekday([job("2026-11-02T09:00:00Z")], ref), null);
});

// Rule: response rate per source counts anything not Applied/Ghosted as a response.
test("responseRateBySource groups and computes rate", () => {
  const rows = responseRateBySource([
    job("2026-10-01T09:00:00Z", "LinkedIn", "Applied"),
    job("2026-10-02T09:00:00Z", "LinkedIn", "Screening"),
    job("2026-10-03T09:00:00Z", "Referral", "Interview R1"),
    job("2026-10-04T09:00:00Z", "Referral", "Rejected — R1"),
    job("2026-10-05T09:00:00Z", null, "Applied"),
  ]);
  const li = rows.find((r) => r.source === "LinkedIn");
  assert.ok(li);
  assert.deepEqual({ sent: li.sent, responses: li.responses, rate: li.rate }, { sent: 2, responses: 1, rate: 50 });
  const ref = rows.find((r) => r.source === "Referral");
  assert.ok(ref);
  assert.deepEqual({ sent: ref.sent, responses: ref.responses, rate: ref.rate }, { sent: 2, responses: 2, rate: 100 });
  const other = rows.find((r) => r.source === "Other");
  assert.ok(other);
  assert.equal(other.sent, 1);
});

// Rule: with nothing saved, the goal defaults to 10 (not the clamp minimum).
test("getGoal defaults to 10 when unset", async () => {
  const { getGoal } = await import("./weekly-goal.ts");
  // no localStorage in node — falls back to default
  assert.equal(getGoal("user-1"), 10);
});

test("unfinished current week preserves previous goal-met weeks", () => {
  const ref = new Date("2026-11-04T12:00:00Z");
  assert.equal(weekStreak([job("2026-10-27"), job("2026-10-28"), job("2026-10-20"), job("2026-10-21")], 2, ref), 2);
});

test("future applications do not count toward this week's goal", () => {
  const ref = new Date("2026-11-04T12:00:00Z");
  assert.equal(weekProgress([job("2026-11-05"), job("2026-11-03")], 2, ref).applied, 1);
});

test("withdrawals and unknown stages are not recorded responses", () => {
  const rows = responseRateBySource([job("2026-11-01", "LinkedIn", "Withdrew"), job("2026-11-02", "LinkedIn", "Saved"), job("2026-11-03", "LinkedIn", "Screening")]);
  assert.deepEqual(rows[0], { source: "LinkedIn", sent: 3, responses: 1, rate: 33 });
});

test("a missed completed week breaks the streak", () => {
  const ref = new Date("2026-11-04T12:00:00Z");
  assert.equal(weekStreak([job("2026-10-20"), job("2026-10-21")], 2, ref), 0);
});
