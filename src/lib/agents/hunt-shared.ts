export type HuntPick = {
  saved_job_id: string;
  title: string;
  company: string | null;
  url: string | null;
  priority: string;
  deadline_at: string | null;
  score: number;
  reason: string;
  next_step: string;
  suggested_resume_id: string | null;
  suggested_resume_name: string | null;
};

export type HuntResult = {
  picks: HuntPick[];
  message: string;
  ranAt: string;
};

export type AgentRunRow = {
  id: string;
  agent: string;
  action: string;
  status: string;
  created_at: string;
  output: HuntResult | null;
  error: string | null;
};

const ROLE_NOISE_WORDS = new Set([
  "a",
  "an",
  "and",
  "the",
  "role",
  "job",
  "position",
  "opening",
  "intern",
  "internship",
  "trainee",
  "graduate",
  "full",
  "time",
  "part",
  "remote",
  "hybrid",
  "onsite",
]);

export function isExpiredDeadline(deadline: string | null): boolean {
  if (!deadline) return false;

  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(deadline);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    const endOfDeadlineDay = Date.UTC(Number(y), Number(m) - 1, Number(d), 23, 59, 59, 999);
    return endOfDeadlineDay < Date.now();
  }

  const parsed = new Date(deadline).getTime();
  return Number.isFinite(parsed) ? parsed < Date.now() : false;
}

export function normalizeRoleKey(role: string | null | undefined): string {
  return (role ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9+#]+/g, " ")
    .split(/\s+/)
    .filter((token) => token && !ROLE_NOISE_WORDS.has(token))
    .sort()
    .join(" ");
}

export function normalizeCompanyKey(company: string | null | undefined): string {
  return (company ?? "")
    .toLowerCase()
    .replace(/\b(private|pvt|limited|ltd|inc|llc|corp|corporation|company|co)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function uniqueActiveHuntPicks(picks: HuntPick[]): HuntPick[] {
  const seen = new Set<string>();
  const cleaned: HuntPick[] = [];

  for (const pick of picks) {
    if (isExpiredDeadline(pick.deadline_at)) continue;
    const roleKey = normalizeRoleKey(pick.title);
    const companyKey = normalizeCompanyKey(pick.company);
    const key = roleKey && companyKey ? `${roleKey}::${companyKey}` : pick.saved_job_id;
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(pick);
  }

  return cleaned;
}