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
      .eq("user_id", context.userId)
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
    const { updateOwnSavedJobStatus } = await import("@/lib/agents/hunt.server");
    return updateOwnSavedJobStatus(context, data.savedJobId, "Applied");
  });

export const markSavedExpired = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { savedJobId: string }) => {
    if (!d?.savedJobId || typeof d.savedJobId !== "string") throw new Error("savedJobId required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { updateOwnSavedJobStatus } = await import("@/lib/agents/hunt.server");
    return updateOwnSavedJobStatus(context, data.savedJobId, "Expired");
  });

export const deleteSavedJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { savedJobId: string }) => {
    if (!d?.savedJobId || typeof d.savedJobId !== "string") throw new Error("savedJobId required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { deleteOwnSavedJob } = await import("@/lib/agents/hunt.server");
    return deleteOwnSavedJob(context, data.savedJobId);
  });

export const markSavedIgnored = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { savedJobId: string }) => {
    if (!d?.savedJobId || typeof d.savedJobId !== "string") throw new Error("savedJobId required");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { updateOwnSavedJobStatus } = await import("@/lib/agents/hunt.server");
    return updateOwnSavedJobStatus(context, data.savedJobId, "Ignored");
  });
