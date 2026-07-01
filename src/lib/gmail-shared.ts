// Client-safe types and matching helpers for Gmail sync.

export type DetectedKind = "applied" | "interview" | "rejection" | "offer" | "followup_reply";
export type SuggestionStatus = "pending" | "accepted" | "dismissed";

export type EmailSuggestion = {
  id: string;
  user_id: string;
  job_id: string | null;
  gmail_msg_id: string;
  thread_id: string | null;
  sender: string;
  sender_domain: string | null;
  subject: string | null;
  snippet: string | null;
  received_at: string;
  detected_kind: DetectedKind;
  suggested_status: string | null;
  suggested_event: { kind: string; title: string; body?: string } | null;
  status: SuggestionStatus;
  created_at: string;
  updated_at: string;
};

const REJECTION_PATTERNS = [
  "unfortunately",
  "not moving forward",
  "not move forward",
  "other candidates",
  "decided not to",
  "we regret",
  "not selected",
  "will not be proceeding",
];
const OFFER_PATTERNS = [
  "offer letter",
  "pleased to offer",
  "excited to offer",
  "extend an offer",
  "job offer",
];
const INTERVIEW_PATTERNS = [
  "interview",
  "schedule a call",
  "chat with",
  "next steps",
  "phone screen",
  "technical round",
  "book a time",
  "calendar link",
  "meet with the team",
];
const APPLIED_PATTERNS = [
  "application received",
  "thanks for applying",
  "thank you for applying",
  "we received your application",
  "your application has been received",
  "received your submission",
];
const FOLLOWUP_HINTS = ["re:", "following up", "checking in"];

export function detectKind(subject: string, snippet: string): DetectedKind | null {
  const text = `${subject}\n${snippet}`.toLowerCase();
  if (OFFER_PATTERNS.some((p) => text.includes(p))) return "offer";
  if (REJECTION_PATTERNS.some((p) => text.includes(p))) return "rejection";
  if (INTERVIEW_PATTERNS.some((p) => text.includes(p))) return "interview";
  if (APPLIED_PATTERNS.some((p) => text.includes(p))) return "applied";
  if (FOLLOWUP_HINTS.some((p) => text.includes(p))) return "followup_reply";
  return null;
}

export function normalizeCompany(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|limited|corp|corporation|co|gmbh|pvt|private|technologies|tech|labs|group)\b\.?/g, "")
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

export function domainOf(email: string): string | null {
  const m = email.match(/@([^>\s]+)/);
  return m ? m[1].toLowerCase().replace(/^mail\.|^email\.|^notifications?\.|^no-?reply\.|^hello\./, "") : null;
}

const GENERIC_ATS = new Set([
  "greenhouse.io", "myworkday.com", "workday.com", "lever.co", "ashbyhq.com",
  "smartrecruiters.com", "icims.com", "successfactors.com", "taleo.net",
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "yahoo.com",
  "linkedin.com", "notifications.linkedin.com", "naukri.com", "indeed.com",
]);

export function matchJobId(
  senderDomain: string | null,
  subject: string,
  snippet: string,
  jobs: { id: string; company: string; url: string | null }[]
): string | null {
  const text = `${subject}\n${snippet}`.toLowerCase();
  // Prefer domain match, but skip generic ATS domains.
  if (senderDomain && !GENERIC_ATS.has(senderDomain)) {
    const rootDomain = senderDomain.split(".").slice(-2).join(".");
    for (const j of jobs) {
      const norm = normalizeCompany(j.company);
      if (!norm) continue;
      if (rootDomain.replace(/\..+$/, "").includes(norm) || norm.includes(rootDomain.replace(/\..+$/, ""))) return j.id;
      if (j.url) {
        try {
          const u = new URL(j.url).hostname.toLowerCase();
          if (u.includes(rootDomain) || rootDomain.includes(u.split(".").slice(-2)[0])) return j.id;
        } catch { /* ignore */ }
      }
    }
  }
  // Fallback: company name appears in subject/snippet.
  let best: { id: string; score: number } | null = null;
  for (const j of jobs) {
    const norm = normalizeCompany(j.company);
    if (norm.length < 3) continue;
    if (text.replace(/[^a-z0-9]/g, "").includes(norm)) {
      const score = norm.length;
      if (!best || score > best.score) best = { id: j.id, score };
    }
  }
  return best?.id ?? null;
}

export function suggestStatus(kind: DetectedKind, currentStatus: string): string | null {
  if (kind === "rejection") {
    if (currentStatus === "Applied") return "Rejected — Direct";
    if (currentStatus === "Screening") return "Rejected — Screening";
    if (currentStatus === "Interview R1") return "Rejected — R1";
    if (currentStatus === "Interview R2") return "Rejected — R2";
    if (currentStatus === "Final Round") return "Rejected — Final";
    return "Rejected — Direct";
  }
  if (kind === "offer") return "Offer";
  if (kind === "interview") {
    if (currentStatus === "Applied" || currentStatus === "Screening") return "Interview R1";
    if (currentStatus === "Interview R1") return "Interview R2";
    if (currentStatus === "Interview R2") return "Final Round";
    return null;
  }
  if (kind === "applied" && currentStatus !== "Applied") return "Applied";
  return null;
}

export function suggestEventFromKind(
  kind: DetectedKind,
  subject: string
): { kind: string; title: string; body?: string } {
  const map: Record<DetectedKind, string> = {
    applied: "email",
    interview: "interview",
    rejection: "rejection",
    offer: "offer",
    followup_reply: "email",
  };
  return { kind: map[kind], title: subject.slice(0, 180) || "(no subject)" };
}
