import { jobsNeedingFollowUp } from "@/lib/follow-up";

export const INTERVIEW_STATUSES = ["Interview R1", "Interview R2", "Final Round", "Interview"] as const;

type JobLike = { id: string; status: string; applied_date: string | null; updated_at: string; company: string; role: string };

/** One answer to "what needs me today?": follow-ups waiting 7+ days, live interviews, and offers still to decide. */
export function buildActionSummary<T extends JobLike>(jobs: T[], now = new Date(), snoozed: Record<string, number> = {}) {
  const byRecent = (a: T, b: T) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
  const followUps = jobsNeedingFollowUp(jobs, now, snoozed);
  const interviews = jobs.filter((j) => (INTERVIEW_STATUSES as readonly string[]).includes(j.status)).sort(byRecent);
  // Only an open offer needs a decision; Joined / Declined are already decided.
  const offers = jobs.filter((j) => j.status === "Offer").sort(byRecent);
  return { followUps, interviews, offers, total: followUps.length + interviews.length + offers.length };
}
