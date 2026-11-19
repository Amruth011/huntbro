export type SignalPost = { company: string | null; category: string; content: string };
export type CompanySignal = { company: string; posts: number; vents: number; interviews: number; wins: number; ghostMentions: number; risk: "High" | "Moderate" | "Low" };

/** Aggregate community posts into per-company signals. Risk is based on ghosting mentions and vent share. */
export function companySignals(posts: SignalPost[]): CompanySignal[] {
  const map = new Map<string, CompanySignal>();
  for (const p of posts) {
    const name = p.company?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const s = map.get(key) ?? { company: name, posts: 0, vents: 0, interviews: 0, wins: 0, ghostMentions: 0, risk: "Low" as const };
    s.posts++;
    if (p.category === "vent" || p.category === "layoff") s.vents++;
    if (p.category === "interview") s.interviews++;
    if (p.category === "win") s.wins++;
    if (/ghost/i.test(p.content)) s.ghostMentions++;
    map.set(key, s);
  }
  return [...map.values()].map((s) => {
    const bad = (s.vents + s.ghostMentions) / s.posts;
    return { ...s, risk: bad >= 0.6 ? "High" : bad >= 0.3 ? "Moderate" : "Low" } as CompanySignal;
  }).sort((a, b) => b.posts - a.posts || a.company.localeCompare(b.company));
}
