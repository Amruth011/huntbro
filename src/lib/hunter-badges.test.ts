import { test } from "node:test";
import { strict as assert } from "node:assert";
import { hunterBadges, encodeHunterPost, decodeHunterPost } from "./hunter-badges";
test("25 applied tracker entries earn the milestone, 24 do not", () => {
  const jobs = Array.from({ length: 25 }, () => ({ status: "Applied", applied_date: "2026-11-12" }));
  assert.deepEqual(hunterBadges(jobs), ["25+ applications tracked"]);
  assert.deepEqual(hunterBadges(jobs.slice(1)), []);
  assert.deepEqual(hunterBadges(jobs.map((j) => ({ ...j, applied_date: null }))), []);
});
test("recorded offers earn an offer badge, interviews do not", () => {
  assert.deepEqual(hunterBadges([{ status: "Offer", applied_date: null }]), ["Offer recorded"]);
  assert.deepEqual(hunterBadges([{ status: "Interview R1", applied_date: "2026-11-12" }]), []);
});
test("badge snapshots preserve post text without exposing private jobs", () => {
  assert.deepEqual(decodeHunterPost(encodeHunterPost("My story", ["Offer recorded"])), { body: "My story", badges: ["Offer recorded"] });
  assert.deepEqual(decodeHunterPost("Old post"), { body: "Old post", badges: [] });
  assert.equal(encodeHunterPost("Private", []), "Private");
});