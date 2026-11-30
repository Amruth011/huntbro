import { STALE_DAYS, WAITING_STATUSES, quietDays } from "@/lib/follow-up";

export const STALE_SNOOZE_KEY = "huntbro-stale-snooze";
/** "Still waiting" hides an application from cleanup for this many days. */
export const STALE_SNOOZE_DAYS = 14;

type JobLike = { id: string; status: string; applied_date: string | null; updated_at: string; created_at?: string };

/** Applications still Applied/Screening with no change for 30+ days. Longest-silent first. */
export function findStaleApplications<T extends JobLike>(jobs: T[], now = new Date(), snoozed: Record<string, number> = {}): (T & { days: number })[] {
  const out: (T & { days: number })[] = [];
  for (const j of jobs) {
    if (!WAITING_STATUSES.has(j.status)) continue;
    if ((snoozed[j.id] ?? 0) > now.getTime()) continue;
    const days = quietDays(j, now);
    if (days >= STALE_DAYS) out.push({ ...j, days });
  }
  return out.sort((a, b) => b.days - a.days);
}

/** Adds "still waiting" snoozes for the given IDs and drops expired ones. */
export function snoozeStale(current: Record<string, number>, ids: string[], now = Date.now()): Record<string, number> {
  const next: Record<string, number> = {};
  for (const [id, until] of Object.entries(current)) if (until > now) next[id] = until;
  for (const id of ids) next[id] = now + STALE_SNOOZE_DAYS * 86_400_000;
  return next;
}

/**
 * Groups the chosen IDs by their current status so a bulk change can be undone exactly.
 * Rows already in `target` and unknown IDs are left out, so they are never touched.
 */
export function groupIdsByStatus(jobs: { id: string; status: string }[], ids: string[], target: string): Map<string, string[]> {
  const wanted = new Set(ids);
  const groups = new Map<string, string[]>();
  for (const j of jobs) {
    if (!wanted.has(j.id) || j.status === target) continue;
    const list = groups.get(j.status) ?? [];
    list.push(j.id);
    groups.set(j.status, list);
  }
  return groups;
}

export function chunk<T>(list: T[], size = 100): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
