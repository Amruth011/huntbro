import { test } from "node:test";
import { strict as assert } from "node:assert";
import { applyDebrief, canSaveDebrief, debriefEventBody, debriefQuestions, mergedEventBody, roundAction } from "./interview-debrief";
import { questionItems } from "./interview-questions";

const job = { id: "j1", role: "Frontend Engineer" };
const input = (over: Partial<Parameters<typeof applyDebrief>[2]> = {}) => ({ round: "Technical round 1", questions: "", takeaways: "", date: "2026-12-05", ...over });

test("first debrief creates notes linked to the application", () => {
  const { notes, added } = applyDebrief(null, job, input({ questions: "Explain hooks\n\n explain hooks \nDesign a feed", takeaways: "Revise caching" }));
  assert.equal(added, 2);
  assert.equal(notes["jobId"], "j1");
  assert.equal(notes["role"], "Frontend Engineer");
  assert.equal(notes["questions"], "Explain hooks\nDesign a feed");
  assert.equal(notes["rounds"], "Technical round 1");
  assert.equal(notes["tips"], "Technical round 1: Revise caching");
  assert.equal(notes["date"], "2026-12-05");
});

test("a later debrief adds only new questions and keeps practised marks on the same questions", () => {
  const existing = { role: "FE", outcome: "Waiting", rounds: "Recruiter screen", questions: "Why Acme?\n\nExplain hooks", mastered: [1], tips: "Be concise", date: "2026-12-01" };
  const { notes, added } = applyDebrief(existing, job, input({ questions: "EXPLAIN HOOKS\nDesign a feed" }));
  assert.equal(added, 1);
  assert.equal(notes["rounds"], "Recruiter screen → Technical round 1");
  assert.equal(notes["tips"], "Be concise");
  assert.equal(notes["role"], "FE");
  const items = questionItems({ questions: String(notes["questions"]), mastered: notes["mastered"] as number[] });
  assert.deepEqual(items.map((q) => [q.text, q.mastered]), [["Why Acme?", false], ["Explain hooks", true], ["Design a feed", false]]);
});

test("the same round debriefed twice is listed once", () => {
  const { notes } = applyDebrief({ rounds: "Screen → technical round 1", questions: "" }, job, input({ takeaways: "Went well" }));
  assert.equal(notes["rounds"], "Screen → technical round 1");
});

test("a debrief needs a round name and at least a question or a takeaway", () => {
  assert.equal(canSaveDebrief(input()), false);
  assert.equal(canSaveDebrief(input({ round: " ", questions: "Q" })), false);
  assert.equal(canSaveDebrief(input({ questions: "Q" })), true);
  assert.equal(canSaveDebrief(input({ takeaways: "Note" })), true);
});

test("timeline text holds takeaways then the questions", () => {
  assert.deepEqual(debriefQuestions("a\nA\n b "), ["a", "b"]);
  assert.equal(debriefEventBody(input({ questions: "Q1\nQ2", takeaways: "Good chat" })), "Good chat\n\nQuestions asked:\n- Q1\n- Q2");
  assert.equal(debriefEventBody(input()), null);
});

test("debriefing a round already on the timeline keeps its text and adds the debrief once", () => {
  const debrief = debriefEventBody(input({ questions: "Explain hooks", takeaways: "Revise caching" }));
  assert.equal(mergedEventBody(null, debrief), debrief);
  assert.equal(mergedEventBody("  ", debrief), debrief);
  const merged = mergedEventBody("Zoom link in invite", debrief);
  assert.equal(merged, `Zoom link in invite\n\n${debrief}`);
  assert.equal(mergedEventBody(merged, debrief), merged);
  assert.equal(mergedEventBody("Zoom link in invite", null), "Zoom link in invite");
  assert.equal(mergedEventBody(null, null), null);
});

test("an upcoming round offers the briefing; a started or undated round offers the debrief", () => {
  const now = new Date("2026-12-13T10:00:00Z");
  assert.equal(roundAction("2026-12-13T10:00:01Z", now), "briefing");
  assert.equal(roundAction("2026-12-13T10:00:00Z", now), "debrief");
  assert.equal(roundAction("2026-12-10T09:00:00Z", now), "debrief");
  assert.equal(roundAction("not a date", now), "debrief");
});
