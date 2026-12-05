export const FOLLOW_UP_DAYS = 7;
/** After this many quiet days an application moves from "follow up" to "gone quiet" cleanup. */
export const STALE_DAYS = 30;
export const WAITING_STATUSES = new Set(["Applied", "Screening"]);

type JobLike = { id: string; status: string; applied_date: string | null; updated_at: string; created_at?: string; company: string; role: string };

/**
 * Whole days since the application was sent or last changed, whichever is later.
 * A row never edited since it was added (e.g. imported from a spreadsheet) counts from its applied date only.
 */
export function quietDays(j: { applied_date: string | null; updated_at: string; created_at?: string }, now = new Date()) {
  const updated = new Date(j.updated_at).getTime();
  const neverEdited = j.created_at !== undefined && Math.abs(updated - new Date(j.created_at).getTime()) < 60_000;
  const applied = j.applied_date ? new Date(j.applied_date).getTime() : updated;
  const ref = neverEdited ? applied : Math.max(applied, updated);
  return Math.floor((now.getTime() - ref) / 86_400_000);
}

/** Jobs still waiting (Applied/Screening) with no change for 7–29 days. Oldest first. */
export function jobsNeedingFollowUp<T extends JobLike>(jobs: T[], now = new Date(), snoozed: Record<string, number> = {}): (T & { days: number })[] {
  const out: (T & { days: number })[] = [];
  for (const j of jobs) {
    if (!WAITING_STATUSES.has(j.status)) continue;
    if ((snoozed[j.id] ?? 0) > now.getTime()) continue;
    const days = quietDays(j, now);
    if (days >= FOLLOW_UP_DAYS && days < STALE_DAYS) out.push({ ...j, days });
  }
  return out.sort((a, b) => b.days - a.days);
}

export function followUpMessage(role: string, company: string, days: number) {
  return `Hi,\n\nI applied for the ${role} role at ${company} about ${days} days ago and wanted to follow up. I'm still very interested and would love to share more about how I can help the team.\n\nIs there any update on the next steps?\n\nThanks for your time,\n`;
}

export const FOLLOW_UP_TONES = [
  { value: "check-in", label: "Gentle check-in", hint: "Polite nudge for the first follow-up" },
  { value: "value-add", label: "Share an update", hint: "Add something new you've done since applying" },
  { value: "decision", label: "Ask for a decision", hint: "Direct, for applications quiet 3+ weeks" },
  { value: "thank-you", label: "After an interview", hint: "Thank them and ask about next steps" },
] as const;
export type FollowUpTone = (typeof FOLLOW_UP_TONES)[number]["value"];

/** Editable follow-up draft. Uses only the role, company, quiet days and an optional contact name; never invents achievements. */
export function followUpDraft(tone: FollowUpTone, role: string, company: string, days: number, contact = "") {
  const hi = contact.trim() ? `Hi ${contact.trim()},` : "Hi,";
  const subject = tone === "thank-you" ? `Thank you: ${role} interview at ${company}` : `Following up: ${role} application at ${company}`;
  const bodies: Record<FollowUpTone, string> = {
    "check-in": followUpMessage(role, company, days).replace(/^Hi,/, hi),
    "value-add": `${hi}\n\nI applied for the ${role} role at ${company} about ${days} days ago. Since then I've [add one recent project, skill or result], which ties closely to what the role needs.\n\nI'm still very keen on the position. Would it help if I shared more detail, or is there an update on next steps?\n\nThanks,\n`,
    "thank-you": `${hi}\n\nThank you for taking the time to speak with me about the ${role} role at ${company}. I enjoyed the conversation and I'm still very interested in the position.\n\nCould you share what the next steps are and when I might expect to hear back?\n\nThanks again,\n`,
    decision: `${hi}\n\nI applied for the ${role} role at ${company} ${days} days ago and haven't heard back yet. I'm weighing my next steps, so could you let me know whether my application is still being considered?\n\nEither way, I appreciate a quick reply.\n\nThanks,\n`,
  };
  return { subject, body: bodies[tone] };
}

/** Style a follow-up starts on: a thank-you once interviews have begun, a direct ask after 3 quiet weeks, otherwise a gentle check-in. */
export function defaultFollowUpTone(status: string | undefined, days: number): FollowUpTone {
  if (status?.includes("Interview")) return "thank-you";
  return days >= 21 ? "decision" : "check-in";
}

export const FOLLOW_UP_SNOOZE_KEY = "huntbro-followup-snooze";
export const FOLLOW_UP_SNOOZE_EVENT = "huntbro-followup-snoozed";
/** Adds a 7-day follow-up snooze for one job to the saved snooze map. */
export function snoozeFollowUp(snoozed: Record<string, number>, id: string, now = Date.now()): Record<string, number> {
  return { ...snoozed, [id]: now + FOLLOW_UP_DAYS * 86_400_000 };
}

/** mailto: link with an encoded subject and body; the address is optional. */
export function followUpMailto(to: string, subject: string, body: string) {
  return `mailto:${encodeURIComponent(to.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
