import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildPreview, detectDateOrder, guessColumns, jobKey, normalizeStatus, parseDate, parseSpreadsheet } from "./job-import";

test("reads quoted commas and line breaks inside cells", () => {
  const grid = parseSpreadsheet('Company,Role,Notes\r\nAcme,"Engineer, Platform","line one\nline two"\r\n');
  assert.deepEqual(grid[1], ["Acme", "Engineer, Platform", "line one\nline two"]);
});

test("guesses common headings from other trackers", () => {
  const map = guessColumns(["Job Title", "Company Name", "Application Status", "Date Applied", "Link"]);
  assert.equal(map.role, 0);
  assert.equal(map.company, 1);
  assert.equal(map.status, 2);
  assert.equal(map.applied_date, 3);
  assert.equal(map.url, 4);
});

test("free-text statuses map to HuntBro stages, unknown text is flagged", () => {
  assert.equal(normalizeStatus("rejected after round 2"), "Rejected — Direct");
  assert.equal(normalizeStatus("Offer declined"), "Offer Declined");
  assert.equal(normalizeStatus("No response"), "Ghosted");
  assert.equal(normalizeStatus("Phone screen"), "Screening");
  assert.equal(normalizeStatus("Technical interview"), "Interview R1");
  assert.equal(normalizeStatus(""), "Applied");
  assert.equal(normalizeStatus("banana"), null);
});

test("dates: ISO, day-first, month-first and month names; impossible dates rejected", () => {
  assert.equal(parseDate("2026-10-05", "dmy"), "2026-10-05");
  assert.equal(parseDate("05/10/2026", "dmy"), "2026-10-05");
  assert.equal(parseDate("05/10/2026", "mdy"), "2026-05-10");
  assert.equal(parseDate("12 Oct 2026", "dmy"), "2026-10-12");
  assert.equal(parseDate("Oct 12, 2026", "dmy"), "2026-10-12");
  assert.equal(parseDate("31/02/2026", "dmy"), null);
  assert.equal(parseDate("soon", "dmy"), null);
  assert.equal(detectDateOrder(["03/04/2026", "04/25/2026"]), "mdy");
  assert.equal(detectDateOrder(["25/04/2026"]), "dmy");
});

test("rows missing company/role or with a bad date are not imported; repeats are skipped", () => {
  const grid = [
    ["Company", "Role", "Date"],
    ["Acme", "Engineer", "2026-10-01"],
    ["", "Designer", "2026-10-01"],
    ["Globex", "Analyst", "someday"],
    ["acme ", "engineer", "2026-10-01"],
    ["Initech", "Dev", "2026-10-03"],
  ];
  const existing = new Set([jobKey("Initech", "Dev", "2026-10-03")]);
  const p = buildPreview(grid, { company: 0, role: 1, applied_date: 2 }, { dateOrder: "dmy", fallbackDate: "2026-11-01", existingKeys: existing });
  assert.equal(p.total, 5);
  assert.equal(p.ready.length, 1);
  assert.equal(p.problems, 2);
  assert.equal(p.duplicates, 2);
  assert.equal(p.ready[0]?.company, "Acme");
});

test("blank date uses the chosen fallback date and blank status becomes Applied", () => {
  const p = buildPreview([["Company", "Role", "Date"], ["Acme", "Engineer", ""]], { company: 0, role: 1, applied_date: 2 },
    { dateOrder: "dmy", fallbackDate: "2026-11-01", existingKeys: new Set() });
  assert.equal(p.ready[0]?.applied_date, "2026-11-01");
  assert.equal(p.ready[0]?.status, "Applied");
});
