// Browser-safe pipeline funnel math. A job counts toward every stage it reached.
const SCREEN = new Set(["Screening", "Interview R1", "Interview R2", "Final Round", "Offer", "Joined", "Offer Declined", "Fired / Laid Off", "Rejected — Screening", "Rejected — R1", "Rejected — R2", "Rejected — Final"]);
const INTERVIEW = new Set(["Interview R1", "Interview R2", "Final Round", "Offer", "Joined", "Offer Declined", "Fired / Laid Off", "Rejected — R1", "Rejected — R2", "Rejected — Final"]);
const OFFER = new Set(["Offer", "Joined", "Offer Declined", "Fired / Laid Off"]);

export type Funnel = { applied: number; screening: number; interview: number; offer: number; ghosted: number; ghostRate: number };

export function pipelineFunnel(jobs: { status: string }[]): Funnel {
  const applied = jobs.filter((j) => j.status !== "Saved").length;
  const count = (s: Set<string>) => jobs.filter((j) => s.has(j.status)).length;
  const ghosted = jobs.filter((j) => j.status === "Ghosted").length;
  return { applied, screening: count(SCREEN), interview: count(INTERVIEW), offer: count(OFFER), ghosted,
    ghostRate: applied ? Math.round((ghosted / applied) * 100) : 0 };
}

export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
