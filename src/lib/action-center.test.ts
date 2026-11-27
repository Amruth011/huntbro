import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { buildActionSummary } from "./action-center";

const now = new Date("2026-10-30T12:00:00Z");
const job = (id: string, status: string, updated: string) => ({ id, status, applied_date: null, updated_at: updated, company: "Acme", role: "Dev" });

describe("buildActionSummary", () => {
  test("counts only open offers, not joined or declined", () => {
    const s = buildActionSummary([job("a", "Offer", "2026-10-29T00:00:00Z"), job("b", "Joined", "2026-10-29T00:00:00Z"), job("c", "Offer Declined", "2026-10-29T00:00:00Z")], now);
    assert.deepEqual(s.offers.map((j) => j.id), ["a"]);
  });
  test("lists interview rounds newest first", () => {
    const s = buildActionSummary([job("old", "Interview R1", "2026-10-01T00:00:00Z"), job("new", "Final Round", "2026-10-28T00:00:00Z"), job("x", "Applied", "2026-10-29T00:00:00Z")], now);
    assert.deepEqual(s.interviews.map((j) => j.id), ["new", "old"]);
  });
  test("follow-ups need 7+ quiet days and total adds every bucket", () => {
    const s = buildActionSummary([job("quiet", "Applied", "2026-10-20T00:00:00Z"), job("fresh", "Applied", "2026-10-28T00:00:00Z"), job("o", "Offer", "2026-10-29T00:00:00Z")], now);
    assert.deepEqual(s.followUps.map((j) => j.id), ["quiet"]);
    assert.equal(s.total, 2);
  });
});
