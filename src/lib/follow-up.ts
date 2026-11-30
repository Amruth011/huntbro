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
