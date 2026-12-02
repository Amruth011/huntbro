import type { Job } from "./jobs-shared.ts";
import { startOfWeekUTC, WEEK_MS, weekProgress } from "./weekly-goal.ts";
import { INTERVIEW_STATUSES } from "./action-center.ts";
import { findStaleApplications } from "./stale-triage.ts";

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const label = (j: Job) => `${j.company} — ${j.role}`;

/**
 * Plain-text weekly update built only from what the user recorded.
 * "Updated this week" uses the row's last change time, so it reflects the
 * latest recorded stage, not a verified event date.
 */
export function buildWeeklyDigest(jobs: Job[], goal: number, now = new Date()): string {
  const start = startOfWeekUTC(now);
  const end = new Date(start.getTime() + WEEK_MS);
  const inWeek = (iso: string | null | undefined) => {
    if (!iso) return false;
    const d = new Date(iso);
    return !Number.isNaN(d.getTime()) && d >= start && d < end && d <= now;
  };
  const progress = weekProgress(jobs, goal, now);
  const changed = jobs.filter((j) => inWeek(j.updated_at));
  const interviews = jobs.filter((j) => (INTERVIEW_STATUSES as readonly string[]).includes(j.status));
  const offers = jobs.filter((j) => j.status === "Offer");
  const rejectedThisWeek = changed.filter((j) => j.status.startsWith("Rejected")).length;
  const quiet = findStaleApplications(jobs, now).length;

  const lines = [
    `Job search update · week of ${fmt(start)} (Mon–Sun UTC)`,
    "",
    `Applied this week: ${progress.applied} of ${progress.goal} target${progress.done ? " ✅" : ""}`,
    `In interviews now: ${interviews.length}`,
    ...interviews.slice(0, 5).map((j) => `  • ${label(j)} (${j.status})`),
    `Open offers: ${offers.length}`,
    ...offers.slice(0, 5).map((j) => `  • ${label(j)}`),
    `Rejections recorded this week: ${rejectedThisWeek}`,
    `Applications quiet for 30+ days: ${quiet}`,
    "",
    "From my HuntBro tracker. Stages are as I recorded them.",
  ];
  return lines.join("\n");
}
