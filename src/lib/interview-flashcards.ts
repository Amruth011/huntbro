import { questionItems, type QuestionNotes, type QuestionCategory } from "./interview-questions";

export type PracticeRow = { id: string; content: string; company: string | null };
export type Flashcard = ReturnType<typeof questionItems>[number] & {
  key: string;
  row: PracticeRow;
  notes: QuestionNotes & { role: string; tips: string; topics: string };
};

export function interviewFlashcards(rows: PracticeRow[]): Flashcard[] {
  return rows.flatMap((row) => {
    try {
      const data: unknown = JSON.parse(row.content);
      if (!data || typeof data !== "object" || !("questions" in data) || typeof data.questions !== "string") return [];
      const raw = data as Record<string, unknown>;
      const notes = {
        questions: data.questions,
        role: typeof raw["role"] === "string" ? raw["role"] : "",
        tips: typeof raw["tips"] === "string" ? raw["tips"] : "",
        topics: typeof raw["topics"] === "string" ? raw["topics"] : "",
        mastered: Array.isArray(raw["mastered"]) ? raw["mastered"].filter((v): v is number => typeof v === "number") : [],
        questionTags: Array.isArray(raw["questionTags"]) ? raw["questionTags"] as QuestionCategory[] : [],
      };
      return questionItems(notes).map((item) => ({ ...item, key: `${row.id}:${item.index}`, row, notes }));
    } catch { return []; }
  });
}

export function filterFlashcards(cards: Flashcard[], company: string, category: string, status: string) {
  return cards.filter((card) => (company === "all" || card.row.company === company)
    && (category === "all" || card.category === category)
    && (status === "all" || (status === "mastered" ? card.mastered : !card.mastered)));
}