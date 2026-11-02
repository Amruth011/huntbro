export type DmTone = "friendly" | "professional" | "bold";

export type DmInput = {
  company: string;
  role: string;
  yourName: string;
  yourRole: string;
  tone: DmTone;
  jobUrl?: string | null;
};

const OPENERS: Record<DmTone, string> = {
  friendly: "Hi {name}! 👋",
  professional: "Hello {name},",
  bold: "Hi {name},",
};

export function referralDm(input: DmInput, contactName = ""): string {
  const name = contactName.trim() || "there";
  const { company, role, yourRole, tone } = input;
  const companyClean = company.trim() || "your company";
  const roleClean = role.trim() || "the role";
  const me = input.yourName.trim() || "me";
  const lines: string[] = [];

  lines.push(OPENERS[tone].replace("{name}", name));

  if (tone === "friendly") {
    lines.push(
      `I've been following ${companyClean} for a while and I really like what the team is building.`,
      `I'm a ${yourRole || "developer"} currently exploring ${roleClean} openings, and I noticed ${companyClean} is hiring for this exact fit.`,
      `If you think someone like me could be a good match, I'd be grateful for a referral — and I promise to make you look good in front of the hiring team! 😄`,
    );
  } else if (tone === "professional") {
    lines.push(
      `I hope this message finds you well.`,
      `I am a ${yourRole || "software professional"} with a strong interest in the ${roleClean} position at ${companyClean}.`,
      `If you feel my background could be relevant, I would be sincerely grateful if you would consider referring me to the hiring team.`,
      `I am happy to share my resume or any details that would make this easy for you.`,
    );
  } else {
    lines.push(
      `I'm applying to the ${roleClean} role at ${companyClean} and I know a referral is the single biggest edge in the process.`,
      `I'm a ${yourRole || "developer"}${me && me !== "me" ? ` (${me})` : ""} — I've done my homework on ${companyClean} and I'm confident I can do this job well.`,
      `Would you be open to referring me? It takes two minutes and I'd owe you one.`,
    );
  }

  lines.push(
    input.jobUrl ? `Job link for reference: ${input.jobUrl}` : `I can share the job link, my resume and anything else you need.`,
    `Thank you so much!`,
  );
  if (tone !== "bold" && input.yourName.trim()) lines.push(`— ${input.yourName.trim()}`);

  return lines.join("\n");
}

/** Follow-up nudge if the referral contact hasn't replied in a few days. */
export function referralFollowUp(company: string, contactName = ""): string {
  const name = contactName.trim() || "there";
  const companyClean = company.trim() || "the company";
  return `Hi ${name}, just gently floating this back up — would you still be comfortable referring me for the role at ${companyClean}? Totally understand if it's not the right moment. Thanks either way!`;
}
