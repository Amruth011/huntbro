/** Fields the dashboard search looks through. Every word typed must appear in at least one of them. */
export type SearchableJob = {
  role: string;
  company: string;
  status?: string | null;
  location?: string | null;
  notes?: string | null;
  source?: string | null;
  category?: string | null;
  work_mode?: string | null;
};

export function searchTokens(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

export function matchesJobSearch(job: SearchableJob, query: string): boolean {
  const tokens = searchTokens(query);
  if (tokens.length === 0) return true;
  const haystack = [job.role, job.company, job.status, job.location, job.notes, job.source, job.category, job.work_mode]
    .filter(Boolean)
    .join(" \u0000 ")
    .toLowerCase();
  return tokens.every((t) => haystack.includes(t));
}
