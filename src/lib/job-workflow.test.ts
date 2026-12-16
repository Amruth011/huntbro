import { test } from "node:test";
import assert from "node:assert/strict";
import { applicationsForResume, applicationsWithDescription, canNegotiateOffer, confirmedRecordedBase, linkedInterview, linkedResumeText, offerFromJob } from "./job-workflow";

const job = { id: "google-swe", company: "Google", role: "Software Engineer", resume_id: "chosen", ctc_currency: "USD", ctc_period: "Monthly", work_mode: "Hybrid" };

const resumes = [{ id: "chosen", name: "Frontend v3" }, { id: "other", name: "Backend" }];
const application = { id: "app", company: "Acme", role: "Engineer", status: "Applied", resume_id: null, resume_version: null, jd_text: null };
test("resume IDs override legacy names, including deleted or unrelated IDs", () => {
  const jobs = [{ ...application, id: "linked", resume_id: "chosen", resume_version: "Backend" }, { ...application, id: "other", resume_id: "deleted", resume_version: "Frontend v3" }];
  assert.deepEqual(applicationsForResume(resumes[0]!, resumes, jobs).map((j) => j.id), ["linked"]);
});
test("legacy version matching ignores case and space but rejects ambiguous names", () => {
  const jobs = [{ ...application, resume_version: " frontend V3 " }];
  assert.equal(applicationsForResume(resumes[0]!, resumes, jobs).length, 1);
  assert.equal(applicationsForResume(resumes[0]!, [...resumes, { id: "duplicate", name: "Frontend v3" }], jobs).length, 0);
  assert.equal(applicationsForResume({ id: "blank", name: " " }, [{ id: "blank", name: " " }], [{ ...application, resume_version: " " }]).length, 0);
});
test("description choices use recorded job text, never notes or empty descriptions", () => {
  const jobs = [{ ...application, id: "recorded", jd_text: " React TypeScript " }, { ...application, id: "blank", jd_text: " " }, application];
  assert.deepEqual(applicationsWithDescription(jobs).map((j) => j.id), ["recorded"]);
  assert.deepEqual(applicationsWithDescription([]), []);
});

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
test("recorded package becomes base only with explicit confirmation and retains units", () => {
  const recorded = { offered_ctc: 45000, offered_ctc_max: null, ctc_currency: "USD", ctc_period: "Monthly" };
  assert.equal(confirmedRecordedBase(recorded, false), null);
  assert.deepEqual(confirmedRecordedBase(recorded, true), { base: "45000", currency: "USD", period: "Monthly" });
});
test("package ranges and unusable amounts never become base pay", () => {
  const recorded = { offered_ctc: 1200000, offered_ctc_max: 1500000, ctc_currency: "INR", ctc_period: "Annual" };
  assert.equal(confirmedRecordedBase(recorded, true), null);
  for (const offered_ctc of [null, 0, -5, NaN, Infinity]) assert.equal(confirmedRecordedBase({ ...recorded, offered_ctc, offered_ctc_max: null }, true), null);
  assert.deepEqual(confirmedRecordedBase({ ...recorded, offered_ctc_max: 1200000 }, true), { base: "1200000", currency: "INR", period: "Annual" });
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