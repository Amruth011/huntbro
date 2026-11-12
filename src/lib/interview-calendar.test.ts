import { test } from "node:test";
import { strict as assert } from "node:assert";
import { interviewIcs, googleInterviewUrl } from "./interview-calendar";
test("interview time retains its timezone and defaults to one hour", () => {
  const e = { id: "round1", title: "Interview", start: "2026-11-12T20:30:00+05:30" };
  const ics = interviewIcs(e);
  assert.ok(ics.includes("DTSTART:20261112T150000Z\r\nDTEND:20261112T160000Z"));
  assert.equal(new URL(googleInterviewUrl(e)).searchParams.get("dates"), "20261112T150000Z/20261112T160000Z");
});
test("date-only interviews are all-day with exclusive next-day end", () => {
  assert.ok(interviewIcs({ id: "1", title: "Interview", start: "2026-12-31", allDay: true }).includes("DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101"));
});
test("calendar text cannot inject events and UTF-8 lines stay within 75 bytes", () => {
  const ics = interviewIcs({ id: "1", start: "2026-11-12T15:00Z", title: "你好".repeat(60) + "\nEND:VEVENT", description: "a,b;c\\d" });
  assert.equal(ics.split("\r\n").filter((l) => l === "END:VEVENT").length, 1);
  assert.ok(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75));
  assert.ok(ics.includes("DESCRIPTION:a\\,b\\;c\\\\d"));
});