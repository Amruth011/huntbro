import { test } from "node:test";
import assert from "node:assert/strict";
import { canNegotiateOffer, linkedInterview, linkedResumeText, offerFromJob } from "./job-workflow";

const job = { id: "google-swe", company: "Google", role: "Software Engineer", resume_id: "chosen", ctc_currency: "USD", ctc_period: "Monthly", work_mode: "Hybrid" };

test("negotiation shortcut requires an Offer, not an application or rejected job", () => {
  assert.equal(canNegotiateOffer({ status: "Offer" }), true);
  for (const status of ["Applied", "Screening", "Interview R1", "Rejected — R1", "Joined", "Offer Declined"]) {
    assert.equal(canNegotiateOffer({ status }), false);
  }
});

test("resume matching loads the linked resume, not an unrelated version", () => {
  assert.equal(linkedResumeText(job, [{ id: "other", name: "Other", content_text: "Python" }, { id: "chosen", name: "Chosen", content_text: "React and TypeScript" }]), "React and TypeScript");
});
test("file-only or missing linked resumes do not invent text", () => {
  assert.equal(linkedResumeText(job, [{ id: "chosen", name: "PDF", content_text: null }]), "");
  assert.equal(linkedResumeText(job, [{ id: "other", name: "Other", content_text: "Python" }]), "");
});
test("offer context retains company, role, currency and period without claiming CTC is base pay", () => {
  const offer = offerFromJob("1", job);
  assert.deepEqual(offer, { id: "1", jobId: "google-swe", company: "Google", role: "Software Engineer", currency: "USD", period: "Monthly", workMode: "Hybrid", base: "", bonus: "", signing: "", benefitsScore: 5, benefits: "" });
});
test("linked interview takes priority over legacy notes", () => {
  const rows = [{ id: "legacy", company: "Google", content: JSON.stringify({ role: "Software Engineer" }) }, { id: "linked", company: "Old name", content: JSON.stringify({ jobId: job.id, role: "Previous role" }) }];
  assert.equal(linkedInterview(job, rows)?.id, "linked");
});
test("legacy interview matching requires both company and role", () => {
  const rows = [{ id: "wrong-role", company: "Google", content: JSON.stringify({ role: "Designer" }) }, { id: "same", company: " google ", content: JSON.stringify({ role: " SOFTWARE ENGINEER " }) }];
  assert.equal(linkedInterview(job, rows)?.id, "same");
  assert.equal(linkedInterview(job, rows.slice(0, 1)), undefined);
});
test("another application link and corrupt notes cannot be reused", () => {
  assert.equal(linkedInterview(job, [{ id: "other-application", company: "Google", content: JSON.stringify({ jobId: "another-id", role: job.role }) }, { id: "broken", company: "Google", content: "old plain text" }]), undefined);
});