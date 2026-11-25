import { test } from "node:test";
import { strict as assert } from "node:assert";
import { interviewFlashcards, filterFlashcards } from "./interview-flashcards";
import { rateQuestion, practiceGroups } from "./interview-questions";

const notes = { questions: "Resolve a conflict\nExplain SQL joins", questionTags: ["behavioral", "technical"] as const, tips: "Explain your own contribution", role: "Engineer", mastered: [0] };
const rows = [{ id: "one", company: "Acme", content: JSON.stringify(notes) }, { id: "two", company: "Globex", content: JSON.stringify({ questions: "Design a cache", questionTags: ["system-design"] }) }];

test("flashcards retain saved questions, categories, role, and interview notes without inventing answers", () => {
  const cards = interviewFlashcards(rows);
  assert.equal(cards.length, 3);
  assert.equal(cards[0]?.text, "Resolve a conflict");
  assert.equal(cards[0]?.category, "behavioral");
  assert.equal(cards[0]?.notes.tips, "Explain your own contribution");
  assert.equal(cards[0]?.notes.role, "Engineer");
  assert.equal(cards[2]?.notes.tips, "");
});
test("company, category, and mastery filters combine without losing mastered cards", () => {
  const cards = interviewFlashcards(rows);
  assert.deepEqual(filterFlashcards(cards, "Acme", "technical", "practice").map((c) => c.text), ["Explain SQL joins"]);
  assert.deepEqual(filterFlashcards(cards, "all", "all", "mastered").map((c) => c.text), ["Resolve a conflict"]);
  assert.equal(filterFlashcards(cards, "all", "all", "all").length, 3);
});
test("Got it is idempotent and excludes that exact question from the cheat sheet", () => {
  const original = { ...notes, questionTags: [...notes.questionTags] };
  const next = rateQuestion(rateQuestion(original, 1, true), 1, true);
  assert.deepEqual(next.mastered, [0, 1]);
  assert.deepEqual(practiceGroups(next), []);
  assert.equal(next.tips, original.tips);
  assert.deepEqual(next.questionTags, original.questionTags);
});
test("Review again explicitly removes mastery and restores that question to practice", () => {
  const next = rateQuestion({ ...notes, questionTags: [...notes.questionTags] }, 0, false);
  assert.deepEqual(next.mastered, []);
  assert.deepEqual(practiceGroups(next).map((g) => g.questions.map((q) => q.text)), [["Resolve a conflict"], ["Explain SQL joins"]]);
});
test("invalid indices and corrupt rows cannot change another question", () => {
  const original = { ...notes, questionTags: [...notes.questionTags] };
  assert.equal(rateQuestion(original, 8, true), original);
  assert.equal(rateQuestion(original, -1, false), original);
  assert.equal(rateQuestion(original, 0.5, true), original);
  assert.deepEqual(interviewFlashcards([{ id: "x", company: null, content: "broken" }, { id: "y", company: null, content: '{"questions":123}' }]), []);
});