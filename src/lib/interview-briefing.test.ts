import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildBriefing, type BriefingRow } from "./interview-briefing";
import type { JobEvent } from "./jobs-shared";

const job = { id: "j1", company: "Acme", role: "Frontend Engineer", jd_text: "We need React and TypeScript. React performance and system design matter." };
const now = new Date("2026-12-01T10:00:00Z");
const ev = (id: string, kind: string, at: string, jobId = "j1"): JobEvent => ({ id, user_id: "u", job_id: jobId, kind, title: id, body: null, occurred_at: at, created_at: at });
const row = (id: string, kind: string, company: string | null, content: unknown): BriefingRow => ({ id, kind, company, content: typeof content === "string" ? content : JSON.stringify(content), created_at: "2026-11-01" });

test("this application's notes list only questions not yet mastered", () => {
  const b = buildBriefing(job, [], [row("n1", "interview", "Acme", { jobId: "j1", role: "Frontend Engineer", questions: "Explain hooks\nDesign a feed\nWhy Acme?", mastered: [1], rounds: "Tech → HR" })], now);
  assert.deepEqual(b.notes?.toPractise, ["Explain hooks", "Why Acme?"]);
  assert.equal(b.notes?.masteredCount, 1);
  assert.equal(b.notes?.rounds, "Tech → HR");
});

test("earlier interviews at the same company are included, other companies are not", () => {
  const b = buildBriefing(job, [], [
    row("n1", "interview", "Acme", { jobId: "j1", questions: "Current" }),
    row("old", "interview", " acme ", { role: "Intern", questions: "Reverse a list" }),
    row("other", "interview", "Globex", { role: "Frontend Engineer", questions: "Globex question" }),
  ], now);
  assert.deepEqual(b.pastAtCompany.map((n) => n.id), ["old"]);
  assert.deepEqual(b.pastAtCompany[0]?.toPractise, ["Reverse a list"]);
});

test("STAR stories need a title and an action; corrupt rows are skipped", () => {
  const b = buildBriefing(job, [], [
    row("s1", "star", null, { title: "Fixed outage", action: "Rolled back and added alerts", result: "0 repeats" }),
    row("s2", "star", null, { title: "No action yet", action: "" }),
    row("bad", "star", null, "{not json"),
  ], now);
  assert.deepEqual(b.stories.map((s) => s.id), ["s1"]);
});

test("next interview is the earliest upcoming one for this job; timeline is newest first", () => {
  const b = buildBriefing(job, [
    ev("past", "interview", "2026-11-20T09:00:00Z"),
    ev("later", "interview", "2026-12-09T09:00:00Z"),
    ev("soon", "interview", "2026-12-03T09:00:00Z"),
    ev("email", "email", "2026-11-25T09:00:00Z"),
    ev("elsewhere", "interview", "2026-12-02T09:00:00Z", "j2"),
  ], [], now);
  assert.equal(b.nextInterview?.id, "soon");
  assert.deepEqual(b.timeline.map((e) => e.id), ["later", "soon", "email", "past"]);
});

test("focus keywords come only from the saved job description", () => {
  assert.ok(buildBriefing(job, [], [], now).focus.includes("react"));
  assert.deepEqual(buildBriefing({ ...job, jd_text: null }, [], [], now).focus, []);
});
