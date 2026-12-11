type Contact = {
  company: string; target_role?: string | null; contact_name?: string | null;
  contact_title?: string | null; email?: string | null; linkedin_url?: string | null;
  job_portal_url?: string | null; location?: string | null; notes?: string | null;
};
type ColdMessage = {
  company: string; recipient_name?: string | null; recipient_title?: string | null;
  channel: string; status: string; notes?: string | null;
};

const safeJobUrl = (url?: string | null) => {
  try { const parsed = new URL(url || ""); return /^https?:$/.test(parsed.protocol) ? parsed.href : ""; }
  catch { return ""; }
};

/** An editable draft, not evidence of an application or a specific interview round. */
export function outreachApplication(contact: Contact | null, message: ColdMessage | null) {
  const company = message?.company || contact?.company || "";
  const lines = [
    message ? `Cold outreach · ${message.channel} · ${message.status}` : "From outreach contact",
    message?.recipient_name || contact?.contact_name,
    message?.recipient_title || contact?.contact_title,
    contact?.email, contact?.linkedin_url, contact?.notes, message?.notes,
  ].filter((line): line is string => !!line?.trim());
  return {
    company, role: contact?.target_role || "", location: contact?.location || "",
    url: safeJobUrl(contact?.job_portal_url),
    source: message ? `Cold outreach / ${message.channel}` : "Outreach",
    notes: [...new Set(lines)].join("\n"),
  };
}