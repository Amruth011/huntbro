import type { Job } from "@/lib/jobs-shared";
import { newOffer, type OfferDraft } from "@/lib/offer-comparison";

export type WorkflowResume = { id: string; name: string; content_text: string | null; file_path?: string | null; file_name?: string | null };

export type ResumeApplication = Pick<Job, "id" | "company" | "role" | "status" | "resume_id" | "resume_version" | "jd_text">;

/** IDs win. Legacy names are safe only when they identify one resume. */
export function applicationsForResume<T extends ResumeApplication>(resume: Pick<WorkflowResume, "id" | "name">, resumes: Pick<WorkflowResume, "id" | "name">[], jobs: T[]): T[] {
  const name = resume.name.trim().toLowerCase();
  const uniqueName = !!name && resumes.filter((r) => r.name.trim().toLowerCase() === name).length === 1;
  return jobs.filter((job) => job.resume_id
    ? job.resume_id === resume.id
    : uniqueName && job.resume_version?.trim().toLowerCase() === name);
}

export function applicationsWithDescription<T extends Pick<Job, "jd_text">>(jobs: T[]): T[] {
  return jobs.filter((job) => !!job.jd_text?.trim());
}

export function canNegotiateOffer(job: Pick<Job, "status">): boolean {
  return job.status === "Offer";
}

export function linkedResumeText(job: Pick<Job, "resume_id">, resumes: WorkflowResume[]): string {
  return resumes.find((resume) => resume.id === job.resume_id)?.content_text ?? "";
}

export function offerFromJob(id: string, job: Pick<Job, "id" | "company" | "role" | "ctc_currency" | "work_mode" | "ctc_period">): OfferDraft {
  // CTC is a package, not verified base pay. Keep the cash breakdown empty.
  return {
    ...newOffer(id), jobId: job.id, company: job.company, role: job.role,
    currency: job.ctc_currency || "INR", workMode: job.work_mode || "",
    period: job.ctc_period === "Monthly" ? "Monthly" : "Annual",
  };
}

/** Copy a single recorded package only after the user confirms it is guaranteed base pay. */
export function confirmedRecordedBase(job: Pick<Job, "offered_ctc" | "offered_ctc_max" | "ctc_currency" | "ctc_period">, confirmed: boolean): Pick<OfferDraft, "base" | "currency" | "period"> | null {
  const amount = job.offered_ctc;
  if (!confirmed || amount == null || !Number.isFinite(amount) || amount <= 0
    || (job.offered_ctc_max != null && job.offered_ctc_max !== amount)) return null;
  return { base: String(amount), currency: job.ctc_currency || "INR", period: job.ctc_period === "Monthly" ? "Monthly" : "Annual" };
}

type InterviewRow = { id: string; company: string | null; content: string };
const normalize = (value: string) => value.trim().toLowerCase();

export function linkedInterview<T extends InterviewRow>(job: Pick<Job, "id" | "company" | "role">, rows: T[]): T | undefined {
  const parsed = rows.map((row) => {
    try {
      const value: unknown = JSON.parse(row.content);
      if (!value || typeof value !== "object") return null;
      const data = value as Record<string, unknown>;
      return { row, jobId: data["jobId"], role: data["role"] };
    } catch { return null; }
  });
  const exact = parsed.find((entry) => entry?.jobId === job.id);
  if (exact) return exact.row;
  // Legacy notes have no job ID: match both company AND role, never company alone.
  return parsed.find((entry) => entry && !entry.jobId && typeof entry.role === "string"
    && normalize(entry.row.company ?? "") === normalize(job.company)
    && normalize(entry.role) === normalize(job.role))?.row;
}