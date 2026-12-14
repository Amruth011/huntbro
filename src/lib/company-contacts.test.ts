import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { contactsForJob, contactStanding, type ContactRow } from "./company-contacts";

const row = (over: Partial<ContactRow>): ContactRow => ({
  id: "c", company: "Acme", contact_name: null, contact_title: null, contact_role: null, email: null,
  linkedin_url: null, status: "To Contact", contacted_at: null, notes: null, ...over,
});

describe("company contacts for an application", () => {
  test("shows people at the same company and never people from other companies", () => {
    const found = contactsForJob({ id: "job-1", company: "Acme Corp" }, [
      row({ id: "a", company: "  acme   corp ", contact_name: "Asha" }),
      row({ id: "b", company: "Acme Corporation", contact_name: "Bala" }),
      row({ id: "c", company: "Other", contact_name: "Chitra" }),
    ]);
    assert.deepEqual(found.map((c) => c.id), ["a"]);
  });

  test("a contact saved from this application is listed first even under another company name", () => {
    const found = contactsForJob({ id: "job-1", company: "Acme" }, [
      row({ id: "replied", contact_name: "Ravi", status: "Replied" }),
      row({ id: "linked", company: "Acme Staffing", contact_name: "Meena", notes: "Application: /jobs/job-1\n\nDraft (not sent):\nHi" }),
      row({ id: "other-job", company: "Elsewhere", contact_name: "Nila", notes: "Application: /jobs/job-12" }),
    ]);
    assert.deepEqual(found.map((c) => [c.id, c.linked]), [["linked", true], ["replied", false]]);
  });

  test("skips company-only entries and drops unusable email or profile links", () => {
    const found = contactsForJob({ id: "job-1", company: "Acme" }, [
      row({ id: "empty" }),
      row({ id: "bad", contact_name: "Dev", email: "not-an-email", linkedin_url: "javascript:alert(1)", contact_role: "Recruiter" }),
      row({ id: "mail", email: " hr@acme.test " }),
    ]);
    assert.deepEqual(found, [
      { id: "bad", name: "Dev", title: "Recruiter", email: null, linkedin: null, status: "To Contact", contactedAt: null, linked: false },
      { id: "mail", name: "hr@acme.test", title: "", email: "hr@acme.test", linkedin: null, status: "To Contact", contactedAt: null, linked: false },
    ]);
  });

  test("describes standing only from the recorded status and date", () => {
    assert.equal(contactStanding({ status: "To Contact", contactedAt: null }), "Not contacted yet");
    assert.equal(contactStanding({ status: "Contacted", contactedAt: "2026-12-01T09:00:00Z" }), "Contacted 2026-12-01 — no reply recorded");
    assert.equal(contactStanding({ status: "Replied", contactedAt: null }), "Replied");
  });
});
