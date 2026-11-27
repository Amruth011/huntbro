import type { Job } from "@/lib/jobs-shared";
import { newOffer, type OfferDraft } from "@/lib/offer-comparison";

export type WorkflowResume = { id: string; name: string; content_text: string | null; file_path?: string | null; file_name?: string | null };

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