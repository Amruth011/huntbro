import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import {
  DEFAULT_LIMITS,
  RateLimitError,
  RateLimitUnavailableError,
} from "./rate-limit-shared";

describe("DEFAULT_LIMITS", () => {
  test("AI extraction is capped at 60/day per user", () => {
    expect(DEFAULT_LIMITS.ai_extract).toBe(60);
  });

  test("AI scraping is capped at 120/day per user", () => {
    expect(DEFAULT_LIMITS.ai_scrape).toBe(120);
  });

  test("Hunt Agent runs are capped at 10/day per user", () => {
    expect(DEFAULT_LIMITS.agent_hunt).toBe(10);
  });

  test("outreach agent is capped at 20/day per user", () => {
    expect(DEFAULT_LIMITS.agent_outreach).toBe(20);
  });

  test("pipeline agent is capped at 30/day per user", () => {
    expect(DEFAULT_LIMITS.agent_pipeline).toBe(30);
  });
});

describe("RateLimitError", () => {
  test("carries a 429 status and the used/limit numbers", () => {
    const err = new RateLimitError("agent_hunt", 10, 10);
    expect(err.status).toBe(429);
    expect(err.message).toContain("agent_hunt");
    expect(err.message).toContain("10/10");
  });
});

describe("RateLimitUnavailableError (fail-closed)", () => {
  test("carries a 503 status so callers surface a retryable error", () => {
    const err = new RateLimitUnavailableError("ai_extract");
    expect(err.status).toBe(503);
    expect(err.kind).toBe("ai_extract");
  });
});
