// Server-only helpers for per-user daily rate limiting and agent-run logging.
// Never import from client code — this file uses the service-role admin client.

import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type RateLimitKind =
  | "ai_extract"
  | "ai_scrape"
  | "agent_hunt"
  | "agent_outreach"
  | "agent_pipeline";

const DEFAULT_LIMITS: Record<RateLimitKind, number> = {
  ai_extract: 60,
  ai_scrape: 120,
  agent_hunt: 10,
  agent_outreach: 20,
  agent_pipeline: 30,
};

export class RateLimitError extends Error {
  status = 429;
  constructor(
    public kind: RateLimitKind,
    public used: number,
    public limit: number,
  ) {
    super(
      `Daily limit reached for ${kind} (${used}/${limit}). Resets at UTC midnight.`,
    );
  }
}

/** Atomically bump today's counter for (user, kind). Throws RateLimitError when over cap. */
export async function checkAndBumpUsage(
  userId: string,
  kind: RateLimitKind,
  limitOverride?: number,
): Promise<{ used: number; limit: number }> {
  const limit = limitOverride ?? DEFAULT_LIMITS[kind];
  const { data, error } = await supabaseAdmin.rpc("bump_ai_usage", {
    _user_id: userId,
    _kind: kind,
    _limit: limit,
  });
  if (error) {
    console.error("[rate-limit] bump failed", { userId, kind, error: error.message });
    // Fail open: don't block the user on infra issues, but log it.
    return { used: 0, limit };
  }
  const row = Array.isArray(data) ? data[0] : data;
  const used = row?.current_count ?? 0;
  const allowed = row?.allowed ?? true;
  if (!allowed) throw new RateLimitError(kind, used, limit);
  return { used, limit };
}

export type AgentRunInput = {
  userId: string;
  agent: string;
  action: string;
  status?: "ok" | "error" | "skipped";
  input?: unknown;
  output?: unknown;
  error?: string | null;
  durationMs?: number;
};

/** Log to agent_runs. Awaitable so callers can ensure the row is visible before responding. Never throws. */
export async function logAgentRun(entry: AgentRunInput): Promise<void> {
  const payload = {
    user_id: entry.userId,
    agent: entry.agent,
    action: entry.action,
    status: entry.status ?? "ok",
    input: (entry.input ?? null) as never,
    output: (entry.output ?? null) as never,
    error: entry.error ?? null,
    duration_ms: entry.durationMs ?? null,
  };
  const { error } = await supabaseAdmin.from("agent_runs").insert(payload);
  if (error) console.error("[agent_runs] insert failed", error.message);
}
