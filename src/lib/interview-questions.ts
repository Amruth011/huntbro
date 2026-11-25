export const QUESTION_CATEGORIES = [
  { value: "behavioral", label: "Behavioral" },
  { value: "technical", label: "Technical / Coding" },
  { value: "system-design", label: "System Design" },
  { value: "ask-them", label: "Questions to Ask Them" },
  { value: "uncategorized", label: "Uncategorized" },
] as const;

export type QuestionCategory = typeof QUESTION_CATEGORIES[number]["value"];
export type QuestionNotes = { questions: string; questionTags?: QuestionCategory[]; mastered?: number[] };

export function questionItems(notes: QuestionNotes) {
  return notes.questions.split("\n").map((text) => text.trim()).filter(Boolean).map((text, index) => ({
    text, index,
    category: QUESTION_CATEGORIES.some((c) => c.value === notes.questionTags?.[index])
      ? notes.questionTags?.[index] ?? "uncategorized" : "uncategorized",
    mastered: notes.mastered?.includes(index) ?? false,
  }));
}

// Match by text, including duplicate occurrences, so inserting/reordering questions
// never transfers a tag or mastered status to a different question.
export function reconcileQuestions<T extends QuestionNotes>(notes: T, questions: string): T {
  const old = questionItems(notes);
  const used = new Set<number>();
  const next = questions.split("\n").map((s) => s.trim()).filter(Boolean).map((text) => {
    const match = old.find((item) => item.text === text && !used.has(item.index));
    if (match) used.add(match.index);
    return match;
  });
  return { ...notes, questions, questionTags: next.map((item) => item?.category ?? "uncategorized"),
    mastered: next.flatMap((item, index) => item?.mastered ? [index] : []) };
}

export function practiceGroups(notes: QuestionNotes) {
  const questions = questionItems(notes).filter((item) => !item.mastered);
  return QUESTION_CATEGORIES.map((category) => ({ ...category,
    questions: questions.filter((item) => item.category === category.value),
  })).filter((group) => group.questions.length > 0);
}

// Ratings are explicit, not toggles: repeating “Got it” must never undo mastery.
export function rateQuestion<T extends QuestionNotes>(notes: T, index: number, mastered: boolean): T {
  const items = questionItems(notes);
  if (!Number.isInteger(index) || !items.some((item) => item.index === index)) return notes;
  const next = new Set(items.filter((item) => item.mastered).map((item) => item.index));
  if (mastered) next.add(index); else next.delete(index);
  return { ...notes, mastered: [...next].sort((a, b) => a - b) };
}