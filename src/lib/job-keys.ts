/** Normalised role/company keys used to spot duplicate applications. */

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
