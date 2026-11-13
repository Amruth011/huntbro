import { test } from "node:test";
import { strict as assert } from "node:assert";
import { practiceGroups, questionItems, reconcileQuestions, type QuestionNotes } from "./interview-questions";

test("legacy flat questions remain uncategorized and keep mastery", () => {
  assert.deepEqual(questionItems({ questions: " First\n\nSecond ", mastered: [1] }), [
    { text: "First", index: 0, category: "uncategorized", mastered: false },
    { text: "Second", index: 1, category: "uncategorized", mastered: true },
  ]);
});
test("cheat sheet groups the four question categories and omits mastered questions", () => {
  const groups = practiceGroups({ questions: "Conflict\nCode\nDesign\nTeam?\nDone", questionTags: ["behavioral", "technical", "system-design", "ask-them", "technical"], mastered: [4] });
  assert.deepEqual(groups.map((g) => [g.value, g.questions.map((q) => q.text)]), [
    ["behavioral", ["Conflict"]], ["technical", ["Code"]], ["system-design", ["Design"]], ["ask-them", ["Team?"]],
  ]);
});
test("question edits preserve tags and mastery through reorder and insertion", () => {
  const notes: QuestionNotes = { questions: "Code\nConflict", questionTags: ["technical", "behavioral"], mastered: [0] };
  const next = reconcileQuestions(notes, "New\nConflict\nCode");
  assert.deepEqual(next.questionTags, ["uncategorized", "behavioral", "technical"]);
  assert.deepEqual(next.mastered, [2]);
});
test("duplicate questions retain their separate status and removed questions lose metadata", () => {
  const notes: QuestionNotes = { questions: "Same\nSame\nGone", questionTags: ["behavioral", "technical", "ask-them"], mastered: [1, 2] };
  const next = reconcileQuestions(notes, "Same\nSame");
  assert.deepEqual(next.questionTags, ["behavioral", "technical"]);
  assert.deepEqual(next.mastered, [1]);
});