export type HunterBadge = "25+ applications tracked" | "Offer recorded";
const PREFIX = "HUNTBRO_POST_V1:";
export function hunterBadges(jobs: { status: string; applied_date: string | null }[]): HunterBadge[] {
  const badges: HunterBadge[] = [];
  if (jobs.filter((j) => j.applied_date && j.status !== "Saved").length >= 25) badges.push("25+ applications tracked");
  if (jobs.some((j) => ["Offer", "Joined", "Offer Declined"].includes(j.status))) badges.push("Offer recorded");
  return badges;
}
export function encodeHunterPost(body: string, badges: HunterBadge[]) {
  return badges.length ? PREFIX + JSON.stringify({ body, badges }) : body;
}
export function decodeHunterPost(content: string): { body: string; badges: HunterBadge[] } {
  if (content.startsWith(PREFIX)) {
    try {
      const data = JSON.parse(content.slice(PREFIX.length));
      if (typeof data.body === "string" && Array.isArray(data.badges)) {
        return { body: data.body, badges: data.badges.filter((b: unknown) => b === "25+ applications tracked" || b === "Offer recorded") };
      }
    } catch { /* Legacy text is still readable. */ }
  }
  return { body: content, badges: [] };
}