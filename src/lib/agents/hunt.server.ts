import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { suggestResumes, type PastJobLite, type ResumeLite } from "@/lib/resume-suggest";
import {
  isExpiredDeadline,
  normalizeCompanyKey,
  normalizeRoleKey,
  type HuntPick,
  type HuntResult,
} from "@/lib/agents/hunt-shared";

type AgentContext = {
  userId: string;
  supabase: SupabaseClient<Database>;
};

type SavedCandidate = {
  id: string;
  title: string;
  company: string | null;
  url: string | null;
  notes: string | null;
  priority: string | null;
  deadline_at: string | null;
  created_at: string;
  status: string | null;
};

function priorityWeight(priority: string | null): number {
  if (priority === "High") return 1.0;
  if (priority === "Low") return 0.4;
  return 0.7;
}

function deadlineWeight(deadline: string | null): number {
  if (!deadline) return 0.3;
  if (isExpiredDeadline(deadline)) return 0;

  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(deadline);
  const deadlineTime = dateOnly
    ? Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]), 23, 59, 59, 999)
    : new Date(deadline).getTime();
  if (!Number.isFinite(deadlineTime)) return 0.3;

  const days = (deadlineTime - Date.now()) / 86400000;
  if (days <= 1) return 1.5;
  if (days <= 3) return 1.2;
  if (days <= 7) return 0.9;
  return 0.5;
}

function stalenessBoost(createdAt: string): number {
  const days = (Date.now() - new Date(createdAt).getTime()) / 86400000;
  if (days >= 7) return 0.4;
  if (days >= 3) return 0.25;
  return 0;
}

function duplicateKey(savedJob: Pick<SavedCandidate, "id" | "title" | "company">): string {
  const roleKey = normalizeRoleKey(savedJob.title);
  const companyKey = normalizeCompanyKey(savedJob.company);
  return roleKey && companyKey ? `${roleKey}::${companyKey}` : `unique:${savedJob.id}`;
}

async function buildAiSteps(topPicks: ScoredCandidate[]) {
  let aiSteps: Array<{ next_step: string; reason: string }> = topPicks.map((pick) => ({
    next_step: "Open the posting and apply now.",
    reason: pick.deadline_at
      ? `Deadline ${new Date(pick.deadline_at).toLocaleDateString()}, priority ${pick.priority ?? "Normal"}.`
      : `Priority ${pick.priority ?? "Normal"}${pick.match ? `, resume match ${pick.match}%` : ""}.`,
  }));

  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey || topPicks.length === 0) return aiSteps;

  try {
    const prompt =
      "For each saved job below, produce ONE short reason (max 14 words) explaining why it's a top pick today, and ONE concrete next step (max 12 words, action verb first). Reply JSON: {\"items\":[{\"reason\":string,\"next_step\":string}]}. Order must match input.\n\n" +
      topPicks
        .map(
          (pick, index) =>
            `${index + 1}. ${pick.title} @ ${pick.company ?? "—"} | priority=${pick.priority ?? "Normal"} | deadline=${pick.deadline_at ?? "none"} | resume_match=${pick.match}%`,
        )
        .join("\n");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: "You are a job-hunt strategist. Reply with valid JSON only, no markdown.",
          },
          { role: "user", content: prompt },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) return aiSteps;
    const json = await response.json();
    const content = json?.choices?.[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(content);

    if (Array.isArray(parsed.items) && parsed.items.length === topPicks.length) {
      aiSteps = parsed.items.map((item: { reason?: string; next_step?: string }, index: number) => ({
        reason: String(item.reason ?? aiSteps[index].reason).slice(0, 140),
        next_step: String(item.next_step ?? aiSteps[index].next_step).slice(0, 120),
      }));
    }
  } catch (error) {
    console.error("[hunt-agent] AI step failed", error);
  }

  return aiSteps;
}

type ScoredCandidate = SavedCandidate & {
  score: number;
  resumeId: string | null;
  resumeName: string | null;
  match: number;
};

export async function runHuntAgentCore(context: AgentContext): Promise<HuntResult> {
  const { checkAndBumpUsage, logAgentRun } = await import("@/lib/rate-limit.server");
  await checkAndBumpUsage(context.userId, "agent_hunt");
  const startedAt = Date.now();
  const supabase = context.supabase;

  const [savedRes, jobsRes, resumesRes, recentRunsRes] = await Promise.all([
    supabase
      .from("saved_jobs")
      .select("id,title,company,url,notes,priority,deadline_at,created_at,status")
      .eq("status", "Saved")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("jobs").select("resume_id,status,jd_text,role,company").limit(200),
    supabase.from("resumes").select("id,name,file_name"),
    supabase
      .from("agent_runs")
      .select("output")
      .eq("agent", "hunt")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  if (savedRes.error) throw new Error(savedRes.error.message);
  const savedAll = ((savedRes.data ?? []) as SavedCandidate[]).filter(
    (savedJob) => !isExpiredDeadline(savedJob.deadline_at),
  );
  const pastJobs = (jobsRes.data ?? []) as PastJobLite[];
  const resumes = (resumesRes.data ?? []) as ResumeLite[];

  const recentPickedIds = new Set<string>();
  for (const row of recentRunsRes.data ?? []) {
    const out = (row as { output: HuntResult | null }).output;
    if (!out?.picks) continue;
    for (const p of out.picks) recentPickedIds.add(p.saved_job_id);
  }
  const freshSaved = savedAll.filter((s) => !recentPickedIds.has(s.id));
  // Fall back to full set only if we'd otherwise have nothing
  const saved = freshSaved.length > 0 ? freshSaved : savedAll;

  if (saved.length === 0) {
    const result: HuntResult = {
      picks: [],
      message:
        "No active saved jobs to triage. Expired jobs are ignored automatically, so save fresh opportunities and re-run the Hunt Agent.",
      ranAt: new Date().toISOString(),
    };
    await logAgentRun({
      userId: context.userId,
      agent: "hunt",
      action: "triage",
      status: "skipped",
      output: result,
      durationMs: Date.now() - startedAt,
    });
    return result;
  }

  const scored: ScoredCandidate[] = saved.map((savedJob) => {
    const jdish = [savedJob.title, savedJob.company, savedJob.notes].filter(Boolean).join(" ");
    const suggestions = suggestResumes(jdish, resumes, pastJobs);
    const top = suggestions[0];
    const matchScore = top ? top.score : 0;
    const score =
      priorityWeight(savedJob.priority) * 0.35 +
      deadlineWeight(savedJob.deadline_at) * 0.35 +
      matchScore * 0.2 +
      stalenessBoost(savedJob.created_at) * 0.1;
    const matchedResume = top ? resumes.find((resume) => resume.id === top.resumeId) : undefined;

    return {
      ...savedJob,
      priority: savedJob.priority ?? "Normal",
      score,
      resumeId: top?.resumeId ?? null,
      resumeName: matchedResume?.name ?? matchedResume?.file_name ?? null,
      match: top?.match ?? 0,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const deduped: ScoredCandidate[] = [];
  for (const candidate of scored) {
    const key = duplicateKey(candidate);
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(candidate);
  }
  const top3 = deduped.slice(0, 3);
  const aiSteps = await buildAiSteps(top3);

  const picks: HuntPick[] = top3.map((pick, index) => ({
    saved_job_id: pick.id,
    title: pick.title,
    company: pick.company,
    url: pick.url,
    priority: pick.priority ?? "Normal",
    deadline_at: pick.deadline_at,
    score: Number(pick.score.toFixed(3)),
    reason: aiSteps[index].reason,
    next_step: aiSteps[index].next_step,
    suggested_resume_id: pick.resumeId,
    suggested_resume_name: pick.resumeName,
  }));

  const result: HuntResult = {
    picks,
    message:
      picks.length === 3
        ? "Top 3 saved jobs picked for today. Duplicates and expired jobs were ignored."
        : `Picked ${picks.length} saved job${picks.length === 1 ? "" : "s"} for today after ignoring duplicates and expired jobs.`,
    ranAt: new Date().toISOString(),
  };

  await logAgentRun({
    userId: context.userId,
    agent: "hunt",
    action: "triage",
    status: "ok",
    input: { candidateCount: saved.length },
    output: result,
    durationMs: Date.now() - startedAt,
  });

  return result;
}
/**
 * Defense-in-depth for saved-job status writes: never rely on RLS alone.
 * Scopes the update to rows owned by the caller's account id and verifies a
 * row was really matched before reporting success.
 */
export async function updateOwnSavedJobStatus(
  context: {
    supabase: SupabaseClient<Database>;
    userId: string;
    claims?: Record<string, unknown> | null;
  },
  savedJobId: string,
  status: string,
): Promise<{ ok: true; missing?: boolean }> {
  const { data, error } = await context.supabase
    .from("saved_jobs")
    .update({ status })
    .eq("id", savedJobId)
    .eq("user_id", context.userId)
    .select("id");

  if (error) throw new Error(error.message);
  // Stale agent picks can reference rows the user already deleted — treat that
  // as a no-op success so the card just disappears instead of erroring.
  if (!data || data.length === 0) return { ok: true, missing: true };
  return { ok: true };
}

/** Permanently removes a saved job, scoped to the caller's own rows. */
export async function deleteOwnSavedJob(
  context: { supabase: SupabaseClient<Database>; userId: string },
  savedJobId: string,
): Promise<{ ok: true; missing?: boolean }> {
  const { data, error } = await context.supabase
    .from("saved_jobs")
    .delete()
    .eq("id", savedJobId)
    .eq("user_id", context.userId)
    .select("id");

  if (error) throw new Error(error.message);
  if (!data || data.length === 0) return { ok: true, missing: true };
  return { ok: true };
}

