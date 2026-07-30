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

const savedJobIdValidator = (d: { savedJobId: string }) => {
  if (!d?.savedJobId || typeof d.savedJobId !== "string") throw new Error("savedJobId required");
  return d;
};

/**
 * Defense-in-depth: never rely on RLS alone for writes. We scope the update to
 * rows the caller actually owns (user_id, or the legacy email-owned rows the
 * saved_jobs policy still honours) and verify a row was really matched.
 */
async function updateOwnSavedJobStatus(
  context: { supabase: any; userId: string; claims: Record<string, unknown> },
  savedJobId: string,
  status: string,
) {
  const email = typeof context.claims?.email === "string" ? context.claims.email : null;
  const ownerFilter = email
    ? `user_id.eq.${context.userId},legacy_owner_email.eq.${email.toLowerCase()}`
    : `user_id.eq.${context.userId}`;

  const { data, error } = await context.supabase
    .from("saved_jobs")
    .update({ status })
    .eq("id", savedJobId)
    .or(ownerFilter)
    .select("id");

  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error("Saved job not found");
  return { ok: true };
}

export const markSavedApplied = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(savedJobIdValidator)
  .handler(async ({ data, context }) =>
    updateOwnSavedJobStatus(context, data.savedJobId, "Applied"),
  );

export const markSavedExpired = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(savedJobIdValidator)
  .handler(async ({ data, context }) =>
    updateOwnSavedJobStatus(context, data.savedJobId, "Expired"),
  );

export const markSavedIgnored = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(savedJobIdValidator)
  .handler(async ({ data, context }) =>
    updateOwnSavedJobStatus(context, data.savedJobId, "Ignored"),
  );
