export const STATUSES = [
  "Applied",
  "Screening",
  "Interview R1",
  "Interview R2",
  "Final Round",
  "Offer",
  "Joined",
  "Offer Declined",
  "Fired / Laid Off",
  "Rejected — Direct",
  "Rejected — Screening",
  "Rejected — R1",
  "Rejected — R2",
  "Rejected — Final",
  "Withdrew",
  "Ghosted",
] as const;
export type Status = (typeof STATUSES)[number];

export const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Training"] as const;
export const WORK_MODES = ["Remote", "Hybrid", "Onsite"] as const;
export type WorkMode = (typeof WORK_MODES)[number];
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

export const statusVar: Record<string, string> = {
  Applied: "var(--status-applied)",
  Screening: "var(--status-screening)",
  "Interview R1": "var(--status-interview)",
  "Interview R2": "var(--status-interview)",
  "Final Round": "var(--status-interview)",
  Interview: "var(--status-interview)", // legacy rows
  Offer: "var(--status-offer)",
  Joined: "var(--status-offer)",
  "Offer Declined": "var(--status-irejected)",
  "Fired / Laid Off": "var(--status-rejected)",
  "Rejected — Direct": "var(--status-rejected)",
  "Rejected — Screening": "var(--status-rejected)",
  "Rejected — R1": "var(--status-rejected)",
  "Rejected — R2": "var(--status-rejected)",
  "Rejected — Final": "var(--status-rejected)",
  Rejected: "var(--status-rejected)", // legacy
  Withdrew: "var(--status-irejected)",
  iRejected: "var(--status-irejected)", // legacy
  Ghosted: "var(--status-ghosted)",
};

export const isRejected = (s: string) => s.startsWith("Rejected") || s === "Rejected";
export const isInterviewStage = (s: string) =>
  s === "Interview R1" || s === "Interview R2" || s === "Final Round" || s === "Interview";
export const isActive = (s: string) => s === "Applied" || s === "Screening" || isInterviewStage(s);
export const isNoResponse = (s: string) => s === "Applied" || s === "Ghosted";

export type Job = {
  id: string;
  user_id: string;
  role: string;
  company: string;
  location: string | null;
  job_type: string | null;
  work_mode: string | null;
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
  jd_text: string | null;
  jd_file_path: string | null;
  jd_file_name: string | null;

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

// Offer reached (includes post-offer outcomes)
export const POST_OFFER_STATUSES = ["Offer", "Joined", "Offer Declined", "Fired / Laid Off"] as const;
export const isOfferStage = (s: string) => (POST_OFFER_STATUSES as readonly string[]).includes(s);
