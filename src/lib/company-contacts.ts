/** Saved outreach contacts that belong to one application — read-only, nothing is inferred. */
export type ContactRow = {
  id: string;
  company: string;
  contact_name: string | null;
  contact_title: string | null;
  contact_role: string | null;
  email: string | null;
  linkedin_url: string | null;
  status: string;
  contacted_at: string | null;
  notes: string | null;
};

export type CompanyContact = {
  id: string;
  name: string;
  title: string;
  email: string | null;
  linkedin: string | null;
  status: string;
  contactedAt: string | null;
  /** True when the contact was saved from this exact application, not just the same company. */
  linked: boolean;
};

const clean = (v: string | null | undefined) => (v ?? "").trim();
const companyKey = (v: string | null | undefined) => clean(v).toLowerCase().replace(/\s+/g, " ");
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RANK: Record<string, number> = { Interviewing: 0, Replied: 1, Contacted: 2, "To Contact": 3, "No Response": 4, Closed: 5 };

function linkedTo(notes: string | null, jobId: string) {
  const marker = `Application: /jobs/${jobId}`;
  const at = (notes ?? "").indexOf(marker);
  if (at < 0) return false;
  const next = (notes ?? "").charAt(at + marker.length);
  return next === "" || !/[A-Za-z0-9_-]/.test(next);
}

/** Contacts saved from this application come first, then people at the same company (name match ignores case and spacing). */
export function contactsForJob(job: { id: string; company: string }, rows: ContactRow[]): CompanyContact[] {
  const key = companyKey(job.company);
  return rows
    .map((row) => {
      const linked = linkedTo(row.notes, job.id);
      if (!linked && (!key || companyKey(row.company) !== key)) return null;
      const email = EMAIL.test(clean(row.email)) ? clean(row.email) : null;
      const linkedin = /^https?:\/\//i.test(clean(row.linkedin_url)) ? clean(row.linkedin_url) : null;
      const name = clean(row.contact_name);
      if (!name && !email && !linkedin) return null;
      return { id: row.id, name: name || email || "LinkedIn contact", title: clean(row.contact_title) || clean(row.contact_role), email, linkedin, status: clean(row.status) || "To Contact", contactedAt: row.contacted_at, linked };
    })
    .filter((c): c is CompanyContact => c !== null)
    .sort((a, b) =>
      Number(b.linked) - Number(a.linked)
      || (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9)
      || (b.contactedAt ?? "").localeCompare(a.contactedAt ?? "")
      || a.name.localeCompare(b.name));
}

/** Plain summary of where the conversation stands, using only the recorded status and date. */
export function contactStanding(c: Pick<CompanyContact, "status" | "contactedAt">): string {
  const day = c.contactedAt ? c.contactedAt.slice(0, 10) : "";
  if (c.status === "To Contact") return "Not contacted yet";
  if (c.status === "Contacted") return day ? `Contacted ${day} — no reply recorded` : "Contacted — no reply recorded";
  return day ? `${c.status} · contacted ${day}` : c.status;
}
