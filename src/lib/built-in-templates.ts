export type BuiltInTemplate = {
  id: string;
  name: string;
  channel: string;
  purpose: string | null;
  subject: string | null;
  body: string;
  builtIn: true;
};

export const CHANNELS = [
  "Email",
  "Cold Gmail",
  "LinkedIn",
  "LinkedIn InMail",
  "Instagram",
  "Twitter/X",
  "WhatsApp",
  "Other",
];

export const PURPOSES = [
  "Job application",
  "Referral request",
  "Networking",
  "Hiring inquiry",
  "Follow-up",
  "Thank you",
  "Other",
];

export const BUILT_IN_TEMPLATES: BuiltInTemplate[] = [
  // ── Email / Cold Gmail ────────────────────────────────────────────────
  {
    id: "builtin-email-hiring-manager",
    name: "Email to hiring manager",
    channel: "Email",
    purpose: "Hiring inquiry",
    subject: "Interested in {role} at {company}",
    body: "Hi {name},\n\nI noticed {company} is doing interesting work and I wanted to reach out about {role} opportunities. I have relevant experience and would be grateful if you could point me to the right person or process.\n\nThank you,\n{sender}",
    builtIn: true,
  },
  {
    id: "builtin-email-recruiter",
    name: "Email to recruiter",
    channel: "Email",
    purpose: "Hiring inquiry",
    subject: "{role} — quick intro from {sender}",
    body: "Hi {name},\n\nI came across the {role} role at {company} and it looks like a strong fit for my background. I've attached my resume and would love to learn more about the process, timeline, and what a great candidate looks like on your side.\n\nHappy to jump on a quick call whenever it suits you.\n\nThanks,\n{sender}",
    builtIn: true,
  },
  {
    id: "builtin-referral-request",
    name: "Referral request (email)",
    channel: "Cold Gmail",
    purpose: "Referral request",
    subject: "Referral request for {role} at {company}",
    body: "Hi {name},\n\nI'm applying for {role} at {company}. If you feel comfortable, would you be open to referring me or sharing any advice about the team? I can send my resume and a short summary.\n\nThanks for considering it,\n{sender}",
    builtIn: true,
  },
  {
    id: "builtin-email-warm-intro",
    name: "Warm intro after mutual connection",
    channel: "Email",
    purpose: "Networking",
    subject: "{mutual} suggested I reach out",
    body: "Hi {name},\n\n{mutual} suggested I get in touch — I'm exploring {role} opportunities and they mentioned your team at {company} would be a great fit for what I do.\n\nWould you be open to a 15-minute intro call next week? I can work around your schedule.\n\nThanks,\n{sender}",
    builtIn: true,
  },
  {
    id: "builtin-email-follow-up",
    name: "Follow-up after no reply",
    channel: "Email",
    purpose: "Follow-up",
    subject: "Following up — {role} at {company}",
    body: "Hi {name},\n\nJust following up on my previous note about {role} opportunities at {company}. I know you're busy, so even a quick direction to the right hiring contact would help.\n\nThank you,\n{sender}",
    builtIn: true,
  },
  {
    id: "builtin-email-post-interview-thanks",
    name: "Thank you after interview",
    channel: "Email",
    purpose: "Thank you",
    subject: "Thanks for today — {role}",
    body: "Hi {name},\n\nThanks for taking the time today to walk me through the {role} at {company}. I especially enjoyed our conversation about {topic}.\n\nI'm even more excited about the opportunity after our chat. Let me know if there's anything else you need from my side.\n\nBest,\n{sender}",
    builtIn: true,
  },
  {
    id: "builtin-email-status-check",
    name: "Status check after interview",
    channel: "Email",
    purpose: "Follow-up",
    subject: "Checking in — {role} process",
    body: "Hi {name},\n\nHope you're doing well. I wanted to check in on where things stand with the {role} process at {company}. I'm still very interested and happy to share anything else that would help the decision.\n\nThanks,\n{sender}",
    builtIn: true,
  },

  // ── LinkedIn ──────────────────────────────────────────────────────────
  {
    id: "builtin-linkedin-connection",
    name: "LinkedIn connection request",
    channel: "LinkedIn",
    purpose: "Networking",
    subject: null,
    body: "Hi {name}, I'm exploring {role} opportunities and admire the work at {company}. Would love to connect and learn if there's a relevant opening or team I should reach out to.",
    builtIn: true,
  },
  {
    id: "builtin-linkedin-connection-alumni",
    name: "LinkedIn — fellow alumni",
    channel: "LinkedIn",
    purpose: "Networking",
    subject: null,
    body: "Hi {name}, fellow {school} grad here. I saw you're at {company} and would love to connect — I'm looking into {role} roles and any advice from someone on the inside would mean a lot.",
    builtIn: true,
  },
  {
    id: "builtin-linkedin-dm-recruiter",
    name: "LinkedIn DM to recruiter",
    channel: "LinkedIn",
    purpose: "Hiring inquiry",
    subject: null,
    body: "Hi {name}, thanks for connecting. I noticed {company} is hiring for {role} — my background lines up well (recent work on {highlight}). Would love to be considered or pointed to the right person on your team. Happy to send my resume.",
    builtIn: true,
  },
  {
    id: "builtin-linkedin-dm-referral",
    name: "LinkedIn DM — referral ask",
    channel: "LinkedIn",
    purpose: "Referral request",
    subject: null,
    body: "Hi {name}, hope you're well. I've applied to {role} at {company} and saw you're on the team. If you feel comfortable, would you be open to referring me internally? Happy to share my resume and a short blurb to make it easy.",
    builtIn: true,
  },
  {
    id: "builtin-linkedin-dm-coffee",
    name: "LinkedIn DM — 15 min coffee chat",
    channel: "LinkedIn",
    purpose: "Networking",
    subject: null,
    body: "Hi {name}, I've been following your work at {company} and would love a quick 15-minute virtual coffee to learn how you got into {role}. No agenda beyond that — I promise to keep it short.",
    builtIn: true,
  },
  {
    id: "builtin-linkedin-inmail-cold",
    name: "LinkedIn InMail — cold pitch",
    channel: "LinkedIn InMail",
    purpose: "Hiring inquiry",
    subject: "{role} at {company} — quick note",
    body: "Hi {name},\n\nI'll keep this short — I'm a {role} with experience in {highlight}, and {company} is one of the few teams I'd move for. Is there an open role or upcoming headcount I should apply to?\n\nHappy to share my resume and a 60-second Loom if useful.\n\n{sender}",
    builtIn: true,
  },
  {
    id: "builtin-linkedin-thanks",
    name: "LinkedIn — thanks for chat",
    channel: "LinkedIn",
    purpose: "Thank you",
    subject: null,
    body: "Thanks again for the chat, {name} — really enjoyed hearing about {topic}. Staying in touch, and let me know if I can ever return the favor.",
    builtIn: true,
  },

  // ── Instagram ─────────────────────────────────────────────────────────
  {
    id: "builtin-instagram-founder",
    name: "Instagram DM to founder",
    channel: "Instagram",
    purpose: "Hiring inquiry",
    subject: null,
    body: "Hey {name}, big fan of what you're building at {company}. I'm a {role} and would love to help — even in a small way. Are you open to chatting about roles (or a trial project) sometime this month?",
    builtIn: true,
  },
  {
    id: "builtin-instagram-creator",
    name: "Instagram DM to creator/agency",
    channel: "Instagram",
    purpose: "Networking",
    subject: null,
    body: "Hey {name}! Your recent post on {topic} was 🔥. I do {role} work and would love to connect — happy to share a portfolio if you're ever hiring or need a freelancer.",
    builtIn: true,
  },

  // ── Twitter / X ───────────────────────────────────────────────────────
  {
    id: "builtin-twitter-dm-cold",
    name: "Twitter/X DM — cold intro",
    channel: "Twitter/X",
    purpose: "Networking",
    subject: null,
    body: "Hey {name}, love your work on {topic}. I'm a {role} looking at {company} — mind if I ask one quick question about the team, or is DM not your thing?",
    builtIn: true,
  },
  {
    id: "builtin-twitter-dm-role",
    name: "Twitter/X DM — role inquiry",
    channel: "Twitter/X",
    purpose: "Hiring inquiry",
    subject: null,
    body: "Hey {name}, saw {company} is hiring {role}. I've been shipping {highlight} — would love to throw my hat in. Best way to apply / who should I ping?",
    builtIn: true,
  },

  // ── WhatsApp ──────────────────────────────────────────────────────────
  {
    id: "builtin-whatsapp-referral",
    name: "WhatsApp — quick referral ask",
    channel: "WhatsApp",
    purpose: "Referral request",
    subject: null,
    body: "Hey {name}! Hope you're doing well 🙂 Quick one — {company} has a {role} opening and I'm applying. Any chance you could refer me? Happy to send my resume + a short blurb so it's zero effort on your side.",
    builtIn: true,
  },
];
