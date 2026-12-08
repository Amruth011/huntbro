import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { filterSaved, isSavedDue, matchesSavedSearch, postponedReminder, reminderDue, deadlinePassed, savedViewCounts, toSavedView } from "./saved-jobs-filter";

const now = new Date("2026-12-08T10:00:00Z");
const past = "2026-12-07T10:00:00Z";
const future = "2026-12-20T10:00:00Z";
const base = { title: "Frontend Engineer", company: "Acme", url: "https://acme.com/careers/42", notes: "Referred by Priya", priority: "Normal", status: "Saved" };

describe("saved jobs search and due view", () => {
  test("every typed word must match across title, company, link or notes", () => {
    for (const q of ["", "  ", "acme", "FRONTEND priya", "careers/42"]) assert.equal(matchesSavedSearch(base, q), true, q);
    assert.equal(matchesSavedSearch(base, "acme backend"), false);
    assert.equal(matchesSavedSearch({ title: "Designer", company: null, notes: null }, "null"), false);
  });

  test("due means still Saved with a reminder or deadline time that has arrived", () => {
    assert.equal(isSavedDue({ ...base, reminder_at: past }, now), true);
    assert.equal(isSavedDue({ ...base, deadline_at: past }, now), true);
    assert.equal(isSavedDue({ ...base, reminder_at: now.toISOString() }, now), true);
    assert.equal(isSavedDue({ ...base, reminder_at: future, deadline_at: future }, now), false);
    assert.equal(isSavedDue(base, now), false);
    assert.equal(isSavedDue({ ...base, reminder_at: "not a date" }, now), false);
  });

  test("expired or applied saved jobs are never due", () => {
    assert.equal(isSavedDue({ ...base, status: "Expired", deadline_at: past }, now), false);
    assert.equal(isSavedDue({ ...base, status: "Applied", reminder_at: past }, now), false);
  });

  test("reminder and deadline are told apart", () => {
    const item = { ...base, reminder_at: past, deadline_at: future };
    assert.equal(reminderDue(item, now), true);
    assert.equal(deadlinePassed(item, now), false);
  });

  test("views combine with search and counts match what each view lists", () => {
    const items = [
      { ...base, reminder_at: past },
      { ...base, title: "Backend Engineer", company: "Beta", url: "https://beta.io/jobs/7", priority: "High" },
      { ...base, title: "Designer", company: "Acme", status: "Expired", priority: "High", deadline_at: past },
    ];
    assert.deepEqual(savedViewCounts(items, now), { all: 3, due: 1, high: 1, expired: 1 });
    assert.deepEqual(filterSaved(items, { query: "", view: "due" }, now).map((i) => i.title), ["Frontend Engineer"]);
    assert.deepEqual(filterSaved(items, { query: "acme", view: "all" }, now).map((i) => i.title), ["Frontend Engineer", "Designer"]);
    assert.deepEqual(filterSaved(items, { query: "beta", view: "due" }, now), []);
  });

  test("unknown view names fall back to All", () => {
    assert.equal(toSavedView("due"), "due");
    assert.equal(toSavedView("archived"), "all");
    assert.equal(toSavedView(undefined), "all");
  });

  test("postponing by 3 days moves the reminder exactly 3 days ahead, so it is no longer due", () => {
    const next = postponedReminder(now, 3);
    assert.equal(next, "2026-12-11T10:00:00.000Z");
    assert.equal(isSavedDue({ ...base, reminder_at: next }, now), false);
  });
});
