import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { suggestResumes, type PastJobLite, type ResumeLite } from "@/lib/resume-suggest";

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

function priorityWeight(p: string): number {
  if (p === "High") return 1.0;
  if (p === "Low") return 0.4;
  return 0.7;
}

function deadlineWeight(deadline: string | null): number {
  if (!deadline) return 0.3;
  const days = (new Date(deadline).getTime() - Date.now()) / 86400000;
  if (days < 0) return 0; // expired
  if (days <= 1) return 1.5;
  if (days <= 3) return 1.2;
  if (days <= 7) return 0.9;
  return 0.5;
}

function stalenessBoost(createdAt: string): number {
  // Older saved jobs need more urgency — nudge them up
  const days = (Date.now() - new Date(createdAt).getTime()) / 86400000;
  if (days >= 7) return 0.4;
  if (days >= 3) return 0.25;
  return 0;
}

export const runHuntAgent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<HuntResult> => {
    const { checkAndBumpUsage, logAgentRun } = await import("@/lib/rate-limit.server");
    await checkAndBumpUsage(context.userId, "agent_hunt");
    const startedAt = Date.now();
    const supabase = context.supabase;

    // 1. Pull candidates + history in parallel
    const [savedRes, jobsRes, resumesRes] = await Promise.all([
      supabase
        .from("saved_jobs")
        .select("id,title,company,url,notes,priority,deadline_at,created_at,status")
        .eq("status", "Saved")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("jobs")
        .select("resume_id,status,jd_text,role,company")
        .limit(200),
      supabase.from("resumes").select("id,name,file_name"),
    ]);

    if (savedRes.error) throw new Error(savedRes.error.message);
    const saved = savedRes.data ?? [];
    const pastJobs = (jobsRes.data ?? []) as PastJobLite[];
    const resumes = (resumesRes.data ?? []) as ResumeLite[];

    if (saved.length === 0) {
      const result: HuntResult = {
        picks: [],
        message:
          "No saved jobs to triage. Save a few opportunities and re-run the Hunt Agent — it'll pick your top 3 for today.",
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

    // 2. Score every saved job (skip expired deadlines)
    const now = Date.now();
    const activeSaved = saved.filter(
      (s) => !s.deadline_at || new Date(s.deadline_at).getTime() >= now,
    );
    type Scored = (typeof saved)[number] & {
      score: number;
      resumeId: string | null;
      resumeName: string | null;
      match: number;
    };
    const scored: Scored[] = activeSaved.map((s) => {
      const jdish = [s.title, s.company, s.notes].filter(Boolean).join(" ");
      const suggestions = suggestResumes(jdish, resumes, pastJobs);
      const top = suggestions[0];
      const matchScore = top ? top.score : 0;
      const base =
        priorityWeight(s.priority) * 0.35 +
        deadlineWeight(s.deadline_at) * 0.35 +
        matchScore * 0.2 +
        stalenessBoost(s.created_at) * 0.1;
      const resumeName =
        top && resumes.find((r) => r.id === top.resumeId)
          ? (resumes.find((r) => r.id === top.resumeId)!.name ??
            resumes.find((r) => r.id === top.resumeId)!.file_name ??
            null)
          : null;
      return {
        ...s,
        score: base,
        resumeId: top?.resumeId ?? null,
        resumeName,
        match: top?.match ?? 0,
      };
    });

    scored.sort((a, b) => b.score - a.score);
    // Dedupe by normalized role+company — keep the highest-scoring instance
    const seen = new Set<string>();
    const deduped: Scored[] = [];
    for (const s of scored) {
      const key = `${(s.title ?? "").trim().toLowerCase()}::${(s.company ?? "").trim().toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(s);
    }
    const top3 = deduped.slice(0, 3);

    // 3. Ask AI for a tight next-step per pick
    const apiKey = process.env.LOVABLE_API_KEY;
    let aiSteps: Array<{ next_step: string; reason: string }> = top3.map((p) => ({
      next_step: "Open the posting and apply now.",
      reason:
        p.deadline_at
          ? `Deadline ${new Date(p.deadline_at).toLocaleDateString()}, priority ${p.priority}.`
          : `Priority ${p.priority}${p.match ? `, resume match ${p.match}%` : ""}.`,
    }));

    if (apiKey) {
      try {
        const prompt =
          "For each saved job below, produce ONE short reason (max 14 words) explaining why it's a top pick today, and ONE concrete next step (max 12 words, action verb first). Reply JSON: {\"items\":[{\"reason\":string,\"next_step\":string}]}. Order must match input.\n\n" +
          top3
            .map(
              (p, i) =>
                `${i + 1}. ${p.title} @ ${p.company ?? "—"} | priority=${p.priority} | deadline=${p.deadline_at ?? "none"} | resume_match=${p.match}%`,
            )
            .join("\n");

        const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model: "google/gemini-3-flash-preview",
            messages: [
              {
                role: "system",
                content:
                  "You are a job-hunt strategist. Reply with valid JSON only, no markdown.",
              },
              { role: "user", content: prompt },
            ],
            response_format: { type: "json_object" },
          }),
        });
        if (res.ok) {
          const json = await res.json();
          const content = json?.choices?.[0]?.message?.content ?? "{}";
          const parsed = JSON.parse(content);
          if (Array.isArray(parsed.items) && parsed.items.length === top3.length) {
            aiSteps = parsed.items.map((it: { reason?: string; next_step?: string }, i: number) => ({
              reason: String(it.reason ?? aiSteps[i].reason).slice(0, 140),
              next_step: String(it.next_step ?? aiSteps[i].next_step).slice(0, 120),
            }));
          }
        }
      } catch (e) {
        console.error("[hunt-agent] AI step failed", e);
      }
    }

    const picks: HuntPick[] = top3.map((p, i) => ({
      saved_job_id: p.id,
      title: p.title,
      company: p.company,
      url: p.url,
      priority: p.priority,
      deadline_at: p.deadline_at,
      score: Number(p.score.toFixed(3)),
      reason: aiSteps[i].reason,
      next_step: aiSteps[i].next_step,
      suggested_resume_id: p.resumeId,
      suggested_resume_name: p.resumeName,
    }));

    const result: HuntResult = {
      picks,
      message:
        picks.length === 3
          ? "Top 3 saved jobs picked for today. Knock them out — Apply once done to move them into your pipeline."
          : `Picked ${picks.length} saved job${picks.length === 1 ? "" : "s"} for today.`,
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
  });

export const listHuntActivity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AgentRunRow[]> => {
    const { data, error } = await context.supabase
      .from("agent_runs")
      .select("id,agent,action,status,created_at,output,error")
      .eq("agent", "hunt")
      .order("created_at", { ascending: false })
      .limit(5);
    if (error) throw new Error(error.message);
    return (data ?? []) as AgentRunRow[];
  });

export const markSavedApplied = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { savedJobId: string }) => {
    if (!d?.savedJobId || typeof d.savedJobId !== "string") throw new Error("savedJobId required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("saved_jobs")
      .update({ status: "Applied" })
      .eq("id", data.savedJobId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
