export const STATUSES = [
  "Applied",
  "Screening",
  "Interview",
  "Offer",
  "Rejected",
  "iRejected",
  "Ghosted",
] as const;
export type Status = (typeof STATUSES)[number];

export const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Training"] as const;
export const SOURCES = [
  "LinkedIn Easy Apply",
  "LinkedIn → Company Site",
  "LinkedIn",
  "Naukri",
  "Indeed",
  "Company Site",
  "Campus / College",
  "Institute / Training",
  "Referral",
  "Other",
] as const;
export const CTC_PERIODS = ["Annual", "Monthly", "Stipend"] as const;
export type CtcPeriod = (typeof CTC_PERIODS)[number];

export const statusVar: Record<Status, string> = {
  Applied: "var(--status-applied)",
  Screening: "var(--status-screening)",
  Interview: "var(--status-interview)",
  Offer: "var(--status-offer)",
  Rejected: "var(--status-rejected)",
  iRejected: "var(--status-irejected)",
  Ghosted: "var(--status-ghosted)",
};

export type Job = {
  id: string;
  user_id: string;
  role: string;
  company: string;
  location: string | null;
  job_type: string | null;
  url: string | null;
  status: string;
  applied_date: string;
  resume_id: string | null;
  resume_version: string | null;
  cover_letter_id: string | null;
  cover_letter_version: string | null;
  notes: string | null;
  source: string | null;
  level: string | null;
  ctc_currency: string | null;
  ctc_period: string | null;
  expected_ctc: number | null;
  expected_ctc_max: number | null;
  offered_ctc: number | null;
  offered_ctc_max: number | null;
  created_at: string;
  updated_at: string;
};

export type JobEvent = {
  id: string;
  user_id: string;
  job_id: string;
  kind: string;
  title: string;
  body: string | null;
  occurred_at: string;
  created_at: string;
};

export const EVENT_KINDS = ["email", "call", "interview", "offer", "rejection", "note"] as const;
