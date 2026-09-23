import { isNoResponse, isOfferStage, isInterviewStage, isRejected, type Job } from "@/lib/jobs-shared";

export type InsightRoute = "/dashboard" | "/outreach" | "/resumes" | "/saved" | "/jobs/new";

export type Insight = {
  id: string;
  tone: "good" | "warn" | "bad" | "info";
  headline: string;
  detail: string;
  action?: { label: string; to: InsightRoute };
};

const MIN_SAMPLE = 3;
const DAY = 1000 * 60 * 60 * 24;

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const daysSince = (d: string) => Math.floor((Date.now() - new Date(d).getTime()) / DAY);

type Bucket = { total: number; responses: number; interviews: number; offers: number };

function group(jobs: Job[], key: (j: Job) => string | null): Map<string, Bucket> {
  const map = new Map<string, Bucket>();
  for (const j of jobs) {
    const k = key(j);
    if (!k) continue;
    const b = map.get(k) ?? { total: 0, responses: 0, interviews: 0, offers: 0 };
    b.total += 1;
    if (!isNoResponse(j.status)) b.responses += 1;
    if (isInterviewStage(j.status) || isOfferStage(j.status)) b.interviews += 1;
    if (isOfferStage(j.status)) b.offers += 1;
    map.set(k, b);
  }
  return map;
}

/** Turns raw application data into a short list of prescriptive takeaways. */
export function buildInsights(jobs: Job[]): Insight[] {
  const out: Insight[] = [];
  const total = jobs.length;
  if (total === 0) return out;

  const overallRate = pct(jobs.filter((j) => !isNoResponse(j.status)).length, total);

  // 1. Silent applications (14+ days, no movement)
  const silent = jobs.filter((j) => j.status === "Applied" && daysSince(j.applied_date) >= 14);
  if (silent.length > 0) {
    const oldest = Math.max(...silent.map((j) => daysSince(j.applied_date)));
    out.push({
      id: "silent",
      tone: silent.length >= 5 ? "bad" : "warn",
      headline: `${silent.length} application${silent.length > 1 ? "s have" : " has"} gone 14+ days silent`,
      detail: `Oldest is ${oldest} days old${silent[0] ? ` (${silent[0].company})` : ""}. Send a short follow-up or mark them ghosted so your funnel stays honest.`,
      action: { label: "Open follow-ups", to: "/outreach" },
    });
  }

  // 2. Best source vs. overall
  const bySource = group(jobs, (j) => j.source);
  const sourceRows = Array.from(bySource, ([name, b]) => ({ name, ...b, rate: pct(b.responses, b.total) }))
    .filter((r) => r.total >= MIN_SAMPLE)
    .sort((a, b) => b.rate - a.rate);
  if (sourceRows.length >= 2) {
    const best = sourceRows[0];
    const worst = sourceRows[sourceRows.length - 1];
    if (best.rate > 0 && best.rate >= worst.rate + 15) {
      const multiple = worst.rate > 0 ? `${(best.rate / worst.rate).toFixed(1)}×` : "far";
      out.push({
        id: "best-source",
        tone: "good",
        headline: `${best.name} converts ${multiple} better than ${worst.name}`,
        detail: `${best.rate}% response over ${best.total} applications vs ${worst.rate}% over ${worst.total}. Shift more effort to ${best.name}.`,
        action: { label: "Filter by source", to: "/dashboard" },
      });
    }
  }

  // 3. Weak source drain
  const drain = sourceRows.find((r) => r.total >= 5 && r.rate === 0);
  if (drain) {
    out.push({
      id: "drain-source",
      tone: "warn",
      headline: `${drain.total} applications via ${drain.name} got zero replies`,
      detail: "That channel isn't paying off yet — try referrals or direct company sites instead of volume applying.",
      action: { label: "Add a contact", to: "/outreach" },
    });
  }

  // 4. Best resume version
  const byResume = group(jobs, (j) => j.resume_version);
  const resumeRows = Array.from(byResume, ([name, b]) => ({ name, ...b, rate: pct(b.responses, b.total) }))
    .filter((r) => r.total >= MIN_SAMPLE)
    .sort((a, b) => b.rate - a.rate);
  if (resumeRows.length >= 2 && resumeRows[0].rate > overallRate) {
    const r = resumeRows[0];
    out.push({
      id: "best-resume",
      tone: "good",
      headline: `Resume "${r.name}" replies at ${r.rate}% vs ${overallRate}% overall`,
      detail: `Across ${r.total} applications. Make it your default for similar roles.`,
      action: { label: "Manage resumes", to: "/resumes" },
    });
  }

  // 5. Interview stage drop-off
  const reachedInterview = jobs.filter(
    (j) => isInterviewStage(j.status) || isOfferStage(j.status) || ["Rejected — R1", "Rejected — R2", "Rejected — Final"].includes(j.status),
  ).length;
  const offers = jobs.filter((j) => isOfferStage(j.status)).length;
  if (reachedInterview >= MIN_SAMPLE) {
    const closeRate = pct(offers, reachedInterview);
    if (closeRate < 20) {
      out.push({
        id: "interview-dropoff",
        tone: "warn",
        headline: `You reach interviews but close only ${closeRate}% of them`,
        detail: `${reachedInterview} interviews → ${offers} offer${offers === 1 ? "" : "s"}. Your resume works; interview prep is the bottleneck.`,
        action: { label: "Review timelines", to: "/dashboard" },
      });
    } else {
      out.push({
        id: "interview-strong",
        tone: "good",
        headline: `You close ${closeRate}% of interviews`,
        detail: `${reachedInterview} interviews → ${offers} offer${offers === 1 ? "" : "s"}. Getting in the room is the constraint — apply wider.`,
        action: { label: "Save more roles", to: "/saved" },
      });
    }
  }

  // 6. Volume / pace
  const last14 = jobs.filter((j) => daysSince(j.applied_date) <= 14).length;
  if (total >= 5 && last14 <= 2) {
    out.push({
      id: "pace",
      tone: "info",
      headline: last14 === 0 ? "No applications in the last 14 days" : `Only ${last14} application${last14 === 1 ? "" : "s"} in the last 14 days`,
      detail: "Pipelines go cold fast. Aim for 3–5 quality applications a week to keep replies flowing.",
      action: { label: "Add a job", to: "/jobs/new" },
    });
  }

  // 7. Early rejection pattern
  const earlyRejects = jobs.filter((j) => j.status === "Rejected — Direct" || j.status === "Rejected — Screening").length;
  const allRejects = jobs.filter((j) => isRejected(j.status)).length;
  if (allRejects >= MIN_SAMPLE && pct(earlyRejects, allRejects) >= 70) {
    out.push({
      id: "early-reject",
      tone: "bad",
      headline: `${pct(earlyRejects, allRejects)}% of rejections happen before a first call`,
      detail: "That usually means resume/JD keyword mismatch or over-reaching on level. Tailor the resume per role before applying.",
      action: { label: "Tune resumes", to: "/resumes" },
    });
  }

  // 8. Missing source data undermines the above
  const noSource = jobs.filter((j) => !j.source).length;
  if (noSource >= 3 && noSource / total >= 0.3) {
    out.push({
      id: "missing-source",
      tone: "info",
      headline: `${noSource} applications have no source recorded`,
      detail: "Source is what tells you which channel actually works. Add it and these insights get sharper.",
      action: { label: "Fill in gaps", to: "/dashboard" },
    });
  }

  return out;
}
