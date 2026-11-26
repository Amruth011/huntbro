import { test } from "node:test";
import assert from "node:assert/strict";
import { outreachDraft, outreachContact } from "./outreach-draft";
import { interviewShareDraft, redactContactDetails } from "./interview-share";
import { sampleOffers, SAMPLE_JD, SAMPLE_RESUME } from "./demo-samples";
import { offerTotals } from "./offer-comparison";
import { atsMatch } from "./ats-match";

const job = { id: "application-1", company: "Example Labs", role: "Engineer", url: "https://example.com/job" };
test("outreach uses recorded context and supplied contribution without inventing achievements", () => {
  const draft = outreachDraft(job, "value", "Sam", "My portfolio: example.com/work");
  assert.ok(draft.message.includes("Hi Sam,"));
  assert.ok(draft.message.includes("Engineer role at Example Labs"));
  assert.ok(draft.message.includes(job.url));
  assert.ok(draft.message.includes("My portfolio: example.com/work"));
  assert.ok(!outreachDraft(job, "value", "", "").message.includes("My portfolio"));
});
test("saving a contact links the application and never claims the draft was sent", () => {
  const payload = outreachContact(job, "owner", "Sam", "sam@example.com", "Draft text");
  assert.equal(payload.user_id, "owner");
  assert.equal(payload.status, "To Contact");
  assert.equal(payload.target_role, "Engineer");
  assert.ok(payload.notes.includes("/jobs/application-1"));
  assert.ok(payload.notes.includes("not sent"));
});
test("interview draft shares only selected questions and opt-in company/process", () => {
  const input = { company: "Private company", role: "Engineer", rounds: "HR → Coding", questions: ["Design a cache"], includeCompany: false, includeProcess: false };
  const draft = interviewShareDraft(input);
  assert.equal(draft.company, "");
  assert.equal(draft.category, "interview");
  assert.equal(draft.content, "Role: Engineer\n\nQuestions asked:\n• Design a cache");
  assert.equal(interviewShareDraft({ ...input, includeCompany: true }).company, "Private company");
});
test("interview privacy scrub removes emails phone numbers and URLs but retains question content", () => {
  assert.equal(redactContactDetails("Ask sam@example.com or +91 98765 43210 https://example.com/me about React"), "Ask [email removed] or [phone removed] [link removed] about React");
});
test("offer samples calculate concrete recurring and first-year cash", () => {
  const [first, second] = sampleOffers();
  assert.ok(first && second);
  assert.deepEqual(offerTotals(first), { annualBase: 1200000, recurring: 1300000, firstYear: 1350000 });
  assert.deepEqual(offerTotals(second), { annualBase: 1300000, recurring: 1300000, firstYear: 1300000 });
});
test("keyword demo has real matched and missing keywords", () => {
  const result = atsMatch(SAMPLE_JD, SAMPLE_RESUME);
  assert.ok(result.score > 0 && result.score < 100);
  assert.ok(result.missing.includes("system design"));
  assert.ok(result.matched.includes("react"));
});