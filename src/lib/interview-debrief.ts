/** After-interview debrief: merges what was just asked into the saved interview notes without touching existing ratings. */
export type DebriefInput = { round: string; questions: string; takeaways: string; date: string };

const str = (v: unknown) => (typeof v === "string" ? v : "");
const key = (s: string) => s.trim().toLowerCase();

/** One question per line; blanks and repeats (ignoring case) are dropped. */
export function debriefQuestions(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of text.split("\n")) {
    const q = line.trim();
    if (!q || seen.has(key(q))) continue;
    seen.add(key(q));
    out.push(q);
  }
  return out;
}

export function canSaveDebrief(input: DebriefInput): boolean {
  return !!input.round.trim() && (debriefQuestions(input.questions).length > 0 || !!input.takeaways.trim());
}

/**
 * Returns the interview notes to save. New questions go at the end so the positions
 * that existing "practised" marks and categories point at never move.
 */
export function applyDebrief(
  existing: Record<string, unknown> | null,
  job: { id: string; role: string },
  input: DebriefInput,
): { notes: Record<string, unknown>; added: number } {
  const round = input.round.trim();
  const takeaways = input.takeaways.trim();
  const oldQuestions = str(existing?.["questions"]).split("\n").map((q) => q.trim()).filter(Boolean);
  const known = new Set(oldQuestions.map(key));
  const fresh = debriefQuestions(input.questions).filter((q) => !known.has(key(q)));

  const oldRounds = str(existing?.["rounds"]).trim();
  const hasRound = oldRounds.split("→").some((r) => key(r) === key(round));
  const oldTips = str(existing?.["tips"]).trim();

  return {
    added: fresh.length,
    notes: {
      role: job.role, outcome: "Waiting", topics: "", rehire: "",
      ...(existing ?? {}),
      jobId: job.id,
      date: input.date || str(existing?.["date"]),
      rounds: hasRound || !round ? oldRounds : [oldRounds, round].filter(Boolean).join(" → "),
      questions: [...oldQuestions, ...fresh].join("\n"),
      tips: takeaways ? [oldTips, `${round}: ${takeaways}`].filter(Boolean).join("\n") : oldTips,
    },
  };
}

/** Timeline entry text: the takeaways, then the questions, so the job page tells the full story. */
export function debriefEventBody(input: DebriefInput): string | null {
  const qs = debriefQuestions(input.questions);
  const parts = [input.takeaways.trim(), qs.length ? `Questions asked:\n${qs.map((q) => `- ${q}`).join("\n")}` : ""].filter(Boolean);
  return parts.length ? parts.join("\n\n").slice(0, 2000) : null;
}

/** Debriefing a round already on the timeline updates that entry: what was written stays, the debrief is added once. */
export function mergedEventBody(existing: string | null | undefined, debrief: string | null): string | null {
  const old = (existing ?? "").trim();
  const add = (debrief ?? "").trim();
  if (!add) return old || null;
  if (!old) return add;
  return old.includes(add) ? old : `${old}\n\n${add}`;
}

/** A round still ahead is prepared for; one that has started (or has no readable time) is debriefed. */
export function roundAction(occurredAt: string, now: Date): "briefing" | "debrief" {
  const at = new Date(occurredAt).getTime();
  return Number.isFinite(at) && at > now.getTime() ? "briefing" : "debrief";
}
