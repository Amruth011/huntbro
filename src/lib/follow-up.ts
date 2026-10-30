export const FOLLOW_UP_DAYS = 7;
const ACTIVE = new Set(["Applied", "Screening"]);

type JobLike = { id: string; status: string; applied_date: string | null; updated_at: string; company: string; role: string };

/** Jobs still waiting (Applied/Screening) with no change for 7+ days. Oldest first. */
export function jobsNeedingFollowUp<T extends JobLike>(jobs: T[], now = new Date(), snoozed: Record<string, number> = {}): (T & { days: number })[] {
  const out: (T & { days: number })[] = [];
  for (const j of jobs) {
    if (!ACTIVE.has(j.status)) continue;
    if ((snoozed[j.id] ?? 0) > now.getTime()) continue;
    const ref = new Date(Math.max(new Date(j.applied_date ?? j.updated_at).getTime(), new Date(j.updated_at).getTime()));
    const days = Math.floor((now.getTime() - ref.getTime()) / 86_400_000);
    if (days >= FOLLOW_UP_DAYS) out.push({ ...j, days });
  }
  return out.sort((a, b) => b.days - a.days);
}

export function followUpMessage(role: string, company: string, days: number) {
  return `Hi,\n\nI applied for the ${role} role at ${company} about ${days} days ago and wanted to follow up. I'm still very interested and would love to share more about how I can help the team.\n\nIs there any update on the next steps?\n\nThanks for your time,\n`;
}
