/**
 * Soft "completeness" model for a job entry.
 * Nothing here is mandatory — it only powers gentle nudges so users notice
 * details they left blank instead of silently ignoring them.
 */

export type CompletenessInput = {
  location?: string | null;
  job_type?: string | null;
  work_mode?: string | null;
  url?: string | null;
  source?: string | null;
  level?: string | null;
  resume_id?: string | null;
  resume_version?: string | null;
  jd_text?: string | null;
  jd_file_path?: string | null;
  notes?: string | null;
  expected_ctc?: string | number | null;
  offered_ctc?: string | number | null;
  status?: string | null;
};

export type OptionalField = {
  key: string;
  label: string;
  /** Nudge weight — "high" items are the ones worth chasing. */
  important?: boolean;
  filled: (job: CompletenessInput) => boolean;
};

const has = (v: unknown) => v !== null && v !== undefined && String(v).trim() !== "";

export const OPTIONAL_FIELDS: OptionalField[] = [
  { key: "location", label: "Location", important: true, filled: (j) => has(j.location) },
  { key: "work_mode", label: "Work mode", important: true, filled: (j) => has(j.work_mode) },
  { key: "job_type", label: "Category", important: true, filled: (j) => has(j.job_type) },
  { key: "source", label: "Source", important: true, filled: (j) => has(j.source) },
  { key: "url", label: "Job link", important: true, filled: (j) => has(j.url) },
  {
    key: "resume",
    label: "Resume used",
    important: true,
    filled: (j) => has(j.resume_id) || has(j.resume_version),
  },
  { key: "level", label: "Level", filled: (j) => has(j.level) },
  {
    key: "jd",
    label: "Job description",
    filled: (j) => has(j.jd_text) || has(j.jd_file_path),
  },
  {
    key: "ctc",
    label: "Salary",
    filled: (j) => has(j.expected_ctc) || has(j.offered_ctc),
  },
  { key: "notes", label: "Notes", filled: (j) => has(j.notes) },
];

export function getMissingFields(job: CompletenessInput): OptionalField[] {
  return OPTIONAL_FIELDS.filter((field) => !field.filled(job));
}

export function getCompleteness(job: CompletenessInput) {
  const missing = getMissingFields(job);
  const filledCount = OPTIONAL_FIELDS.length - missing.length;
  const percent = Math.round((filledCount / OPTIONAL_FIELDS.length) * 100);
  return {
    missing,
    missingImportant: missing.filter((m) => m.important),
    filledCount,
    total: OPTIONAL_FIELDS.length,
    percent,
  };
}
