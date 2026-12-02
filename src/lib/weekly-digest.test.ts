import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildWeeklyDigest } from "./weekly-digest.ts";
import type { Job } from "./jobs-shared.ts";

const now = new Date("2026-12-02T12:00:00Z"); // Wednesday
const job = (p: Partial<Job>): Job => ({ id: Math.random().toString(), company: "Acme", role: "Analyst", status: "Applied", applied_date: "2026-12-01", updated_at: "2026-12-01T10:00:00Z", created_at: "2026-12-01T10:00:00Z", ...p } as Job);

test("counts only this week's applications against the target", () => {
  const text = buildWeeklyDigest([job({}), job({}), job({ applied_date: "2026-11-25" })], 5, now);
  assert.ok(text.includes("Applied this week: 2 of 5 target"), text);
  assert.ok(text.includes("week of 30 Nov"), text);
});

test("lists current interviews and open offers, not joined or declined", () => {
  const text = buildWeeklyDigest([job({ company: "Zeta", status: "Interview R1" }), job({ company: "Beta", status: "Offer" }), job({ company: "Old", status: "Joined" })], 10, now);
  assert.ok(text.includes("In interviews now: 1"), text);
  assert.ok(text.includes("Zeta — Analyst (Interview R1)"), text);
  assert.ok(text.includes("Open offers: 1"), text);
  assert.ok(!text.includes("Old —"));
});

test("rejections count only when recorded this week; 30+ day quiet jobs are counted", () => {
  const text = buildWeeklyDigest([
    job({ status: "Rejected — R1", updated_at: "2026-12-02T09:00:00Z" }),
    job({ status: "Rejected — Direct", updated_at: "2026-11-20T09:00:00Z" }),
    job({ status: "Applied", applied_date: "2026-10-01", created_at: "2026-10-01T00:00:00Z", updated_at: "2026-10-01T00:00:00Z" }),
  ], 10, now);
  assert.ok(text.includes("Rejections recorded this week: 1"), text);
  assert.ok(text.includes("Applications quiet for 30+ days: 1"), text);
});
