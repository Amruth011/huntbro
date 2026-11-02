import assert from "node:assert/strict";
import { test } from "node:test";
import { referralDm, referralFollowUp } from "./referral-dm.ts";

const base = {
  company: "Linear",
  role: "Frontend Engineer",
  yourName: "Amruth",
  yourRole: "frontend developer",
  tone: "friendly" as const,
  jobUrl: "https://linear.app/careers/1",
};

// Rule: every message names the company and the role it asks about.
test("dm mentions company and role", () => {
  for (const tone of ["friendly", "professional", "bold"] as const) {
    const msg = referralDm({ ...base, tone });
    assert.ok(msg.includes("Linear"), `${tone} mentions company`);
    assert.ok(msg.includes("Frontend Engineer"), `${tone} mentions role`);
  }
});

// Rule: tone changes the wording, not the ask.
test("tones produce distinct openings", () => {
  const f = referralDm({ ...base, tone: "friendly" });
  const p = referralDm({ ...base, tone: "professional" });
  const b = referralDm({ ...base, tone: "bold" });
  assert.ok(f.includes("Hi there! 👋"));
  assert.ok(p.includes("Hello there,"));
  assert.ok(!b.includes("👋"));
  assert.notEqual(f, p);
  assert.notEqual(p, b);
});

// Rule: the contact's name is addressed, defaulting to a polite generic.
test("uses contact name when provided", () => {
  const msg = referralDm(base, "Priya");
  assert.ok(msg.startsWith("Hi Priya!"));
});

// Rule: the job link is included when available.
test("includes job url", () => {
  assert.ok(referralDm(base).includes("https://linear.app/careers/1"));
  const noUrl = referralDm({ ...base, jobUrl: null });
  assert.ok(noUrl.includes("share the job link"));
});

// Rule: the follow-up nudge is short and still names the company.
test("follow-up references company", () => {
  const n = referralFollowUp("Linear", "Priya");
  assert.ok(n.startsWith("Hi Priya,"));
  assert.ok(n.includes("Linear"));
  assert.ok(n.length < referralDm({ ...base, tone: "friendly" }).length);
});
