import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { AgentRunRow, HuntResult } from "@/lib/agents/hunt-shared";

export type { AgentRunRow, HuntPick, HuntResult } from "@/lib/agents/hunt-shared";

export const runHuntAgent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<HuntResult> => {
    const { runHuntAgentCore } = await import("@/lib/agents/hunt.server");
    return runHuntAgentCore(context);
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

export const markSavedExpired = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { savedJobId: string }) => {
    if (!d?.savedJobId || typeof d.savedJobId !== "string") throw new Error("savedJobId required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("saved_jobs")
      .update({ status: "Expired" })
      .eq("id", data.savedJobId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const markSavedIgnored = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { savedJobId: string }) => {
    if (!d?.savedJobId || typeof d.savedJobId !== "string") throw new Error("savedJobId required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("saved_jobs")
      .update({ status: "Ignored" })
      .eq("id", data.savedJobId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
