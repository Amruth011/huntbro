import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { matchesJobSearch } from "./job-search";

const job = { role: "Frontend Engineer", company: "Acme", status: "Applied", location: "Bengaluru", notes: "Referred by Priya", source: "LinkedIn", category: "Full-time", work_mode: "Remote" };

describe("dashboard search", () => {
  test("empty search shows every job", () => {
    assert.equal(matchesJobSearch(job, "   "), true);
  });
  test("matches company, role, location, notes and source, ignoring case", () => {
    for (const q of ["acme", "FRONTEND", "bengaluru", "priya", "linkedin", "remote"]) assert.equal(matchesJobSearch(job, q), true, q);
  });
  test("every word must match somewhere, across different fields", () => {
    assert.equal(matchesJobSearch(job, "acme remote"), true);
    assert.equal(matchesJobSearch(job, "acme onsite"), false);
  });
  test("missing optional fields never match", () => {
    assert.equal(matchesJobSearch({ role: "Designer", company: "Beta", notes: null }, "null"), false);
  });
});
