export const OUTREACH_KINDS = [
  { value: "cold", label: "Recruiter introduction" },
  { value: "referral", label: "Alumni / referral request" },
  { value: "week", label: "7-day follow-up" },
  { value: "value", label: "14-day value check-in" },
] as const;
export type OutreachKind = typeof OUTREACH_KINDS[number]["value"];

export function outreachDraft(job: { company: string; role: string; url: string | null }, kind: OutreachKind, contact: string, contribution: string) {
  const greeting = contact.trim() ? `Hi ${contact.trim()},` : "Hello,";
  const context = `the ${job.role} role at ${job.company}`;
  const link = job.url ? `\n\nJob posting: ${job.url}` : "";
  const detail = contribution.trim() ? `\n\n${contribution.trim()}` : "";
  const body = kind === "referral"
    ? `I'm interested in ${context}. If you're comfortable, would you consider referring me or pointing me to the right person? I'm happy to share my resume and more about my background.`
    : kind === "week"
      ? `I'm following up on my application for ${context}. I'd appreciate any update on the process or next steps. Please let me know if I can provide anything else.`
      : kind === "value"
        ? `I'm checking in on ${context} and remain interested in the opportunity. I'd welcome a conversation if the team is still hiring.`
        : `I'm interested in ${context} and would love to learn whether my background could be a fit. May I send you my resume or arrange a brief conversation?`;
  return { subject: `${kind === "week" || kind === "value" ? "Following up: " : "Interest in: "}${job.role} · ${job.company}`, message: `${greeting}\n\n${body}${detail}${link}\n\nThank you for your time.` };
}

export function outreachContact(job: { id: string; company: string; role: string; url: string | null }, userId: string, contact: string, email: string, message: string) {
  return { user_id: userId, company: job.company, target_role: job.role, contact_name: contact.trim() || null, email: email.trim() || null, job_portal_url: job.url, priority: "Medium", status: "To Contact", notes: `Application: /jobs/${job.id}\n\nDraft (not sent):\n${message}` };
}