// Pure rate-limit types and errors — safe to import from tests and client
// bundles (no server-only dependencies). The enforcement logic lives in
// rate-limit.server.ts.

export type RateLimitKind =
  | "ai_extract"
  | "ai_scrape"
  | "agent_hunt"
  | "agent_outreach"
  | "agent_pipeline";

export const DEFAULT_LIMITS: Record<RateLimitKind, number> = {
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

/** Thrown when the usage counter itself fails — AI paths fail closed so a
 * broken limiter can never turn into unlimited spend. */
export class RateLimitUnavailableError extends Error {
  status = 503;
  constructor(public kind: RateLimitKind) {
    super(`Usage tracking is unavailable for ${kind}. Please try again shortly.`);
  }
}
