import type { Job } from "./jobs-shared.ts";

/** Monday 00:00 UTC of the week containing `d`. */
export function startOfWeekUTC(d: Date): Date {
  const day = d.getUTCDay(); // 0 = Sunday
  const offset = (day + 6) % 7;
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - offset));
  monday.setUTCHours(0, 0, 0, 0);
  return monday;
}

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const GOAL_KEY = "huntbro-weekly-goal";
const GOAL_MIN = 1;
export const GOAL_MAX = 100;
export const DEFAULT_GOAL = 10;

export function normalizeGoal(value: number): number {
  return Number.isFinite(value) ? Math.min(GOAL_MAX, Math.max(GOAL_MIN, Math.round(value))) : DEFAULT_GOAL;
}

export function getGoal(userId?: string | null): number {
  if (typeof window === "undefined" || !userId) return DEFAULT_GOAL;
  try {
    const raw = localStorage.getItem(`${GOAL_KEY}:${userId}`);
    if (raw == null || raw === "") return DEFAULT_GOAL;
    return normalizeGoal(Number(raw));
  } catch {
    return DEFAULT_GOAL;
  }
}

export function setGoal(value: number, userId?: string | null) {
  const goal = normalizeGoal(value);
  if (typeof window !== "undefined" && userId) {
    try { localStorage.setItem(`${GOAL_KEY}:${userId}`, String(goal)); } catch { /* apply anyway */ }
  }
  return goal;
}

/** Jobs applied within the week (Mon–Sun UTC) containing `ref`. */
export function jobsAppliedThisWeek(jobs: Job[], ref: Date): Job[] {
  const weekStart = startOfWeekUTC(ref);
  const nextWeek = new Date(weekStart.getTime() + WEEK_MS);
  return jobs.filter((j) => {
    if (!j.applied_date) return false;
    const d = new Date(j.applied_date);
    return !Number.isNaN(d.getTime()) && d >= weekStart && d < nextWeek && d <= ref;
  });
}

export type WeekProgress = {
  applied: number;
  goal: number;
  remaining: number;
  pct: number;
  done: boolean;
};

export function weekProgress(jobs: Job[], goal: number, ref: Date): WeekProgress {
  const g = normalizeGoal(goal);
  const applied = jobsAppliedThisWeek(jobs, ref).length;
  const pct = g > 0 ? Math.min(100, Math.round((applied / g) * 100)) : 0;
  return {
    applied,
    goal: g,
    remaining: Math.max(0, g - applied),
    pct,
    done: applied >= g,
  };
}

/** Consecutive goal-met weeks. An unfinished current week preserves the
 * previous streak; a missed completed week breaks it. */
export function weekStreak(jobs: Job[], goal: number, ref: Date): number {
  const g = normalizeGoal(goal);
  let streak = 0;
  let cursor = startOfWeekUTC(ref);
  if (jobsAppliedThisWeek(jobs, ref).length < g) cursor = new Date(cursor.getTime() - WEEK_MS);
  for (let i = 0; i <= jobs.length; i++) {
    const end = new Date(Math.min(ref.getTime(), cursor.getTime() + WEEK_MS - 1));
    if (jobsAppliedThisWeek(jobs, end).length < g) break;
    streak++;
    cursor = new Date(cursor.getTime() - WEEK_MS);
  }
  return streak;
}

/** Weekday (0–6, Sunday=0) with the most applications, ignoring the current
 *  partial week so a quiet Monday never wins by default. */
export function bestApplyWeekday(jobs: Job[], ref: Date): number | null {
  const thisWeekStart = startOfWeekUTC(ref);
  const counts = new Array(7).fill(0) as number[];
  for (const j of jobs) {
    if (!j.applied_date) continue;
    const d = new Date(j.applied_date);
    if (Number.isNaN(d.getTime()) || d >= thisWeekStart) continue;
    counts[d.getUTCDay()]++;
  }
  const total = counts.reduce((a, b) => a + b, 0);
  if (total === 0) return null;
  let best = 0;
  for (let i = 1; i < 7; i++) if (counts[i] > counts[best]) best = i;
  return counts[best] === 0 ? null : best;
}

/** Recorded responses only. Withdrawals, unknown states and undated saves
 * are not evidence of a recruiter response. */
export function responseRateBySource(jobs: Job[]): { source: string; sent: number; responses: number; rate: number }[] {
  const map = new Map<string, { sent: number; responses: number }>();
  for (const j of jobs) {
    if (!j.applied_date || Number.isNaN(new Date(j.applied_date).getTime())) continue;
    const src = (j.source ?? "").trim() || "Other";
    const e = map.get(src) ?? { sent: 0, responses: 0 };
    e.sent++;
    if (["Screening", "Interview", "Interview R1", "Interview R2", "Final Round", "Offer", "Joined", "Offer Declined", "Fired / Laid Off"].includes(j.status) || j.status.startsWith("Rejected")) e.responses++;
    map.set(src, e);
  }
  return Array.from(map, ([source, e]) => ({
    source,
    sent: e.sent,
    responses: e.responses,
    rate: e.sent > 0 ? Math.round((e.responses / e.sent) * 100) : 0,
  })).sort((a, b) => b.sent - a.sent);
}
