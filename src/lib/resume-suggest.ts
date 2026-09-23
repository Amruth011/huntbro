import { isInterviewStage, isOfferStage, type Job } from "@/lib/jobs-shared";

const STOP = new Set(
  "a an the and or but if then else for to of in on at by with from as is are was were be been being have has had do does did will would should could may might must can this that these those you your our their its it we they he she them us not no yes about into over under above below more less than so such very just also only own same each any all some few many most other another new used using use work working works role roles job jobs company companies team teams year years month months day days req requirement requirements responsibilities responsibility skills skill experience experiences preferred required must have good strong excellent ability able across within including plus etc eg ie".split(
    /\s+/,
  ),
);

function tokenize(text: string): string[] {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[-.]+|[-.]+$/g, ""))
    .filter((t) => t.length >= 2 && t.length <= 30 && !STOP.has(t) && !/^\d+$/.test(t));
}

function bag(text: string): Map<string, number> {
  const m = new Map<string, number>();
  for (const t of tokenize(text)) m.set(t, (m.get(t) || 0) + 1);
  return m;
}

function cosine(a: Map<string, number>, b: Map<string, number>): number {
  if (!a.size || !b.size) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const v of a.values()) na += v * v;
  for (const v of b.values()) nb += v * v;
  for (const [k, va] of a) {
    const vb = b.get(k);
    if (vb) dot += va * vb;
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

// Weight per past-job outcome — how "successful" was this application?
function statusWeight(status: string): number {
  if (isOfferStage(status)) return 3;
  if (status === "Final Round") return 2.2;
  if (status === "Interview R2") return 1.8;
  if (status === "Interview R1") return 1.4;
  if (isInterviewStage(status)) return 1.4;
  if (status === "Screening") return 0.6;
  if (status === "Applied" || status === "Ghosted") return 0.15;
  // rejections at deeper stages still show the resume got through
  if (status === "Rejected — Final") return 1.3;
  if (status === "Rejected — R2") return 1.0;
  if (status === "Rejected — R1") return 0.7;
  if (status === "Rejected — Screening") return 0.3;
  return 0.1;
}

export type ResumeLite = { id: string; name?: string | null; file_name?: string | null };
export type PastJobLite = Pick<Job, "resume_id" | "status" | "jd_text" | "role" | "company">;

export type ResumeSuggestion = {
  resumeId: string;
  score: number; // 0-1 relevance
  match: number; // percentage 0-100
  responseRate: number; // 0-1 historical response rate
  usedCount: number;
};

export function suggestResumes(
  jdText: string,
  resumes: ResumeLite[],
  pastJobs: PastJobLite[],
): ResumeSuggestion[] {
  const jd = bag(jdText);
  if (!jd.size || !resumes.length) return [];

  return resumes
    .map((r) => {
      const used = pastJobs.filter((j) => j.resume_id === r.id);
      if (!used.length) {
        return { resumeId: r.id, score: 0, match: 0, responseRate: 0, usedCount: 0 };
      }
      let weightedSim = 0;
      let weightSum = 0;
      let responded = 0;
      for (const j of used) {
        const w = statusWeight(j.status);
        const text = [j.jd_text, j.role, j.company].filter(Boolean).join(" ");
        const sim = cosine(jd, bag(text));
        weightedSim += sim * w;
        weightSum += w;
        if (w >= 1.4) responded += 1;
      }
      const score = weightSum ? weightedSim / weightSum : 0;
      return {
        resumeId: r.id,
        score,
        match: Math.round(score * 100),
        responseRate: used.length ? responded / used.length : 0,
        usedCount: used.length,
      };
    })
    .filter((s) => s.usedCount > 0 && s.match > 0)
    .sort((a, b) => b.score * (1 + b.responseRate) - a.score * (1 + a.responseRate));
}
