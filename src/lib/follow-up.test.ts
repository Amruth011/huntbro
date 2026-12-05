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

describe("follow-up drafts", () => {
  test("each tone names the role, company and days, and differs from the others", async () => {
    const { followUpDraft, FOLLOW_UP_TONES } = await import("./follow-up");
    const tones = FOLLOW_UP_TONES.filter((t) => t.value !== "thank-you");
    const bodies = tones.map((t) => followUpDraft(t.value, "Analyst", "Acme", 12).body);
    for (const b of bodies) { assert.match(b, /Analyst/); assert.match(b, /Acme/); assert.match(b, /12 days/); }
    assert.equal(new Set(bodies).size, 3);
  });
  test("after-interview note thanks them, names the role and company, and never says 'I applied'", async () => {
    const { followUpDraft } = await import("./follow-up");
    const d = followUpDraft("thank-you", "Analyst", "Acme", 2, "Priya");
    assert.match(d.body, /^Hi Priya,\n\nThank you/);
    assert.match(d.body, /Analyst role at Acme/);
    assert.doesNotMatch(d.body, /I applied|days ago/);
    assert.match(d.subject, /^Thank you: Analyst interview at Acme$/);
  });
  test("starting style: thank-you during interviews, decision after 21 quiet days, else check-in", async () => {
    const { defaultFollowUpTone } = await import("./follow-up");
    assert.equal(defaultFollowUpTone("Interview Round 2", 30), "thank-you");
    assert.equal(defaultFollowUpTone("Applied", 21), "decision");
    assert.equal(defaultFollowUpTone("Applied", 20), "check-in");
    assert.equal(defaultFollowUpTone(undefined, 3), "check-in");
  });
  test("a sent follow-up is snoozed for exactly 7 days and keeps other snoozes", async () => {
    const { snoozeFollowUp } = await import("./follow-up");
    assert.deepEqual(snoozeFollowUp({ a: 5 }, "b", 1000), { a: 5, b: 1000 + 7 * 86_400_000 });
  });
  test("greets the contact by name when given", async () => {
    const { followUpDraft } = await import("./follow-up");
    assert.match(followUpDraft("check-in", "Analyst", "Acme", 9, " Priya ").body, /^Hi Priya,/);
    assert.match(followUpDraft("decision", "Analyst", "Acme", 9).body, /^Hi,/);
  });
  test("email link encodes subject and body so & and line breaks survive", async () => {
    const { followUpMailto } = await import("./follow-up");
    const url = followUpMailto("hr@acme.com", "R&D role", "Line 1\nLine 2");
    assert.equal(url, "mailto:hr%40acme.com?subject=R%26D%20role&body=Line%201%0ALine%202");
  });
});
