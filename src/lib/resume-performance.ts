import { isNoResponse, isOfferStage, type Job } from "@/lib/jobs-shared";

type PerfJob = Pick<Job, "status" | "resume_id" | "resume_version">;
type PerfResume = { id: string; name: string };

export const NO_RESUME = "No resume recorded";
export type ResumePerformanceRow = { key: string; name: string; total: number; rate: number; offers: number };

/**
 * Which resume an application counts under. A saved resume linked by ID wins; a typed
 * version name joins a saved resume only when exactly one has that name, otherwise it
 * stays its own row. Nothing recorded returns null.
 */
export function resumeGroup(job: Pick<PerfJob, "resume_id" | "resume_version">, resumes: PerfResume[]): { key: string; name: string } | null {
  const linked = job.resume_id ? resumes.find((r) => r.id === job.resume_id) : undefined;
  if (linked) return { key: `id:${linked.id}`, name: linked.name.trim() || "Untitled resume" };
  const version = job.resume_version?.trim() ?? "";
  if (!version) return null;
  const lower = version.toLowerCase();
  if (!job.resume_id) {
    const named = resumes.filter((r) => r.name.trim().toLowerCase() === lower);
    const only = named.length === 1 ? named[0] : undefined;
    if (only) return { key: `id:${only.id}`, name: only.name.trim() };
  }
  return { key: `version:${lower}`, name: version };
}

/** Response rate per resume from recorded stages; applications with no resume are listed last, never ranked. */
export function resumePerformance(jobs: PerfJob[], resumes: PerfResume[], limit = 8): ResumePerformanceRow[] {
  const map = new Map<string, { name: string; total: number; responses: number; offers: number }>();
  for (const job of jobs) {
    const group = resumeGroup(job, resumes) ?? { key: "none", name: NO_RESUME };
    const entry = map.get(group.key) ?? { name: group.name, total: 0, responses: 0, offers: 0 };
    entry.total += 1;
    if (!isNoResponse(job.status)) entry.responses += 1;
    if (isOfferStage(job.status)) entry.offers += 1;
    map.set(group.key, entry);
  }
  const rows = Array.from(map, ([key, v]) => ({ key, name: v.name, total: v.total, rate: Math.round((v.responses / v.total) * 100), offers: v.offers }));
  const ranked = rows.filter((r) => r.key !== "none").sort((a, b) => b.rate - a.rate || b.total - a.total).slice(0, limit);
  return [...ranked, ...rows.filter((r) => r.key === "none")];
}
