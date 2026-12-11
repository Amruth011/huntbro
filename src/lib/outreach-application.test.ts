import { test } from "node:test";
import assert from "node:assert/strict";
import { outreachApplication } from "./outreach-application";

test("contact draft preserves recorded role, contact details and safe job link", () => {
  const draft = outreachApplication({ company: "Acme", target_role: "Engineer", contact_name: "Sam", email: "sam@example.test", job_portal_url: "https://example.test/job", notes: "Asked for resume", location: "Pune" }, null);
  assert.equal(draft.company, "Acme"); assert.equal(draft.role, "Engineer");
  assert.equal(draft.location, "Pune"); assert.equal(draft.url, "https://example.test/job");
  assert.equal(draft.source, "Outreach"); assert.match(draft.notes, /sam@example.test/);
  assert.match(draft.notes, /Asked for resume/);
});
test("cold reply uses linked target role, not the recipient title or message subject", () => {
  const draft = outreachApplication({ company: "Acme", target_role: "Developer", contact_name: "Old contact" }, { company: "Acme", recipient_name: "Sam", recipient_title: "Recruiter", channel: "Email", status: "Interview", notes: "Round not specified" });
  assert.equal(draft.role, "Developer"); assert.equal(draft.source, "Cold outreach / Email");
  assert.match(draft.notes, /Interview/); assert.match(draft.notes, /Sam/);
  assert.equal("status" in draft, false);
});
test("unlinked messages leave unknown role blank and reject unsafe job URLs", () => {
  assert.equal(outreachApplication(null, { company: "Acme", recipient_title: "CEO", channel: "LinkedIn", status: "Replied" }).role, "");
  assert.equal(outreachApplication({ company: "Acme", job_portal_url: "javascript:alert(1)" }, null).url, "");
  assert.equal(outreachApplication({ company: "Acme", job_portal_url: "not a url" }, null).url, "");
});