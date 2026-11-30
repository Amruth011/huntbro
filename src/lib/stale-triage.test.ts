import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { chunk, findStaleApplications, groupIdsByStatus, snoozeStale } from "./stale-triage";
import { jobsNeedingFollowUp } from "./follow-up";

const now = new Date("2026-11-30T12:00:00Z");
const job = (id: string, status: string, date: string) => ({ id, status, applied_date: date, updated_at: date, company: "X", role: "Y" });

describe("stale application cleanup", () => {
  test("flags Applied and Screening jobs silent for 30+ days, longest first", () => {
    const list = findStaleApplications([
      job("a", "Applied", "2026-10-20T00:00:00Z"),
      job("b", "Screening", "2026-09-01T00:00:00Z"),
      job("fresh", "Applied", "2026-11-10T00:00:00Z"),
    ], now);
    assert.deepEqual(list.map((j) => j.id), ["b", "a"]);
  });
  test("never flags interviews, offers, rejections or already ghosted jobs", () => {
    const old = "2026-08-01T00:00:00Z";
    const list = findStaleApplications([job("i", "Interview R1", old), job("o", "Offer", old), job("r", "Rejected — Direct", old), job("g", "Ghosted", old)], now);
    assert.equal(list.length, 0);
  });
  test("a recent change resets the silence clock", () => {
    const j = { ...job("a", "Applied", "2026-09-01T00:00:00Z"), updated_at: "2026-11-25T00:00:00Z" };
    assert.equal(findStaleApplications([j], now).length, 0);
  });
  test("an old application imported today still counts as quiet", () => {
    const imported = { ...job("a", "Applied", "2026-09-01"), created_at: "2026-11-30T10:00:00Z", updated_at: "2026-11-30T10:00:05Z" };
    assert.equal(findStaleApplications([imported], now).length, 1);
  });
  test("still-waiting snooze hides a job for 14 days", () => {
    const snoozed = snoozeStale({}, ["a"], now.getTime());
    assert.equal(findStaleApplications([job("a", "Applied", "2026-09-01T00:00:00Z")], now, snoozed).length, 0);
    const later = new Date(now.getTime() + 15 * 86_400_000);
    assert.equal(findStaleApplications([job("a", "Applied", "2026-09-01T00:00:00Z")], later, snoozed).length, 1);
  });
  test("follow-ups stop at 30 days so a job is never in both lists", () => {
    const jobs = [job("followup", "Applied", "2026-11-15T00:00:00Z"), job("stale", "Applied", "2026-10-01T00:00:00Z")];
    assert.deepEqual(jobsNeedingFollowUp(jobs, now).map((j) => j.id), ["followup"]);
    assert.deepEqual(findStaleApplications(jobs, now).map((j) => j.id), ["stale"]);
  });
});

describe("bulk status undo groups", () => {
  test("groups by previous status and skips rows already at the target", () => {
    const g = groupIdsByStatus([
      { id: "a", status: "Applied" }, { id: "b", status: "Screening" }, { id: "c", status: "Applied" },
      { id: "d", status: "Ghosted" }, { id: "e", status: "Applied" },
    ], ["a", "b", "c", "d"], "Ghosted");
    assert.deepEqual([...g.entries()], [["Applied", ["a", "c"]], ["Screening", ["b"]]]);
  });
  test("splits long ID lists into batches", () => {
    assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  });
});
