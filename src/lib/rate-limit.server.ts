// Server-only helpers for per-user daily rate limiting and agent-run logging.
// Never import from client code — this file uses the service-role admin client.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  DEFAULT_LIMITS,
  RateLimitError,
  RateLimitUnavailableError,
  type RateLimitKind,
} from "./rate-limit-shared";

export { RateLimitError, RateLimitUnavailableError, DEFAULT_LIMITS };
export type { RateLimitKind };

/** Atomically bump today's counter for (user, kind). Throws RateLimitError when over cap.
 * Fails CLOSED: if the counter itself errors, we throw RateLimitUnavailableError
 * instead of letting the request through — a broken limiter must never become
 * unlimited AI spend. */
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
    throw new RateLimitUnavailableError(kind);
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
