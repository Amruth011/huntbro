import { keywords } from "@/lib/ats-match";
import { questionItems, type QuestionCategory } from "@/lib/interview-questions";
import { linkedInterview } from "@/lib/job-workflow";
import type { Job, JobEvent } from "@/lib/jobs-shared";

export type BriefingRow = { id: string; kind: string; company: string | null; content: string; created_at: string };
export type BriefingNotes = {
  id: string; role: string; date: string; outcome: string; rounds: string; topics: string; tips: string;
  toPractise: string[]; masteredCount: number; questionCount: number;
};
export type BriefingStory = { id: string; title: string; situation: string; task: string; action: string; result: string };
export type Briefing = {
  notes: BriefingNotes | null;
  pastAtCompany: BriefingNotes[];
  stories: BriefingStory[];
  timeline: JobEvent[];
  nextInterview: JobEvent | null;
  focus: string[];
};

/** Questions worth asking any interviewer. Generic on purpose — HuntBro never invents company facts. */
export const QUESTIONS_TO_ASK = [
  "What does success look like in this role after the first 90 days?",
  "What is the biggest challenge the team is working through right now?",
  "How is the team structured, and who would I work with most closely?",
  "How do you give feedback and measure performance here?",
  "What do you enjoy most about working on this team?",
  "What are the next steps in the process, and when should I expect to hear back?",
] as const;

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const same = (a: string | null, b: string) => (a ?? "").trim().toLowerCase() === b.trim().toLowerCase();

function readJson(content: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(content);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch { return null; }
}

function toNotes(row: BriefingRow): BriefingNotes | null {
  const d = readJson(row.content);
  if (!d) return null;
  const mastered = Array.isArray(d["mastered"]) ? d["mastered"].filter((n): n is number => typeof n === "number") : [];
  const tags = Array.isArray(d["questionTags"]) ? (d["questionTags"] as QuestionCategory[]) : [];
  const items = questionItems({ questions: text(d["questions"]), questionTags: tags, mastered });
  return {
    id: row.id, role: text(d["role"]), date: text(d["date"]), outcome: text(d["outcome"]),
    rounds: text(d["rounds"]), topics: text(d["topics"]), tips: text(d["tips"]),
    toPractise: items.filter((q) => !q.mastered).map((q) => q.text),
    masteredCount: items.filter((q) => q.mastered).length,
    questionCount: items.length,
  };
}

function toStory(row: BriefingRow): BriefingStory | null {
  const d = readJson(row.content);
  if (!d || !text(d["title"]) || !text(d["action"])) return null;
  return { id: row.id, title: text(d["title"]), situation: text(d["situation"]), task: text(d["task"]), action: text(d["action"]), result: text(d["result"]) };
}

/** Everything the user already recorded about one application, gathered for the 30 minutes before a call. */
export function buildBriefing(
  job: Pick<Job, "id" | "company" | "role" | "jd_text">,
  events: JobEvent[],
  rows: BriefingRow[],
  now: Date = new Date(),
): Briefing {
  const interviews = rows.filter((r) => r.kind === "interview");
  const linkedRow = linkedInterview(job, interviews);
  const own = events.filter((e) => e.job_id === job.id);
  const upcoming = own
    .filter((e) => e.kind === "interview" && new Date(e.occurred_at).getTime() >= now.getTime())
    .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
  return {
    notes: linkedRow ? toNotes(linkedRow) : null,
    pastAtCompany: interviews
      .filter((r) => r.id !== linkedRow?.id && same(r.company, job.company))
      .map(toNotes)
      .filter((n): n is BriefingNotes => !!n && (n.questionCount > 0 || !!n.rounds || !!n.topics)),
    stories: rows.filter((r) => r.kind === "star").map(toStory).filter((s): s is BriefingStory => !!s),
    timeline: [...own].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)).slice(0, 6),
    nextInterview: upcoming[0] ?? null,
    focus: job.jd_text?.trim() ? keywords(job.jd_text).slice(0, 12) : [],
  };
}
