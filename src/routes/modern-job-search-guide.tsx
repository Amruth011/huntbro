import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowRight, UserCheck, Mail, MessageSquare, Clock, TrendingUp } from "lucide-react";
import { Logo } from "@/components/Logo";

const SITE_URL = "https://huntbro.lovable.app";
const URL = SITE_URL + "/modern-job-search-guide";
const TITLE = "The modern job search: referrals, pitches and outreach (2026 guide) — HuntBro";
const DESC =
  "Most jobs today are landed through referrals, warm outreach and a sharp pitch — not mass applying. A practical, modern job-search guide: how to find referrers, write the DM, follow up, and track it all free with HuntBro.";

const FAQS = [
  {
    q: "Do referrals really get you hired faster than applying online?",
    a: "Yes — consistently. Referred candidates usually skip the resume pile, get a human review within days, and convert to interviews at a far higher rate than portal applications. Applying online is still worth doing in parallel, but for every 10 portal applications, spend at least one hour asking 3 people for referrals.",
  },
  {
    q: "How do I ask someone for a referral without it being awkward?",
    a: "Keep it short and easy to say yes to: one message that says who you are, the exact role you want, why you think you fit, and a clear ask — 'Would you be open to referring me? It takes two minutes.' Offer to send your resume and the job link. Most people are happy to refer a friendly, prepared candidate.",
  },
  {
    q: "What should a cold DM to a hiring manager look like?",
    a: "Three to five sentences. Who you are and what you do, one concrete reason you're interested in their team, one proof point (shipped something, similar stack, relevant result), then the ask. Attach the job link. No resume in the first DM unless they ask.",
  },
  {
    q: "How long should I wait before following up on a referral request?",
    a: "3–4 days. Send one gentle nudge — people are busy, not uninterested. If there's still no reply after a week, move to the next contact at the same company rather than pushing the same person.",
  },
  {
    q: "How do I keep track of referrals, DMs and follow-ups?",
    a: "Use HuntBro free: save each job, track every DM and follow-up in the outreach section with built-in templates, and the follow-up radar flags anything that's been quiet for a week so nobody slips through.",
  },
];

export const Route = createFileRoute("/modern-job-search-guide")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:url", content: URL },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Article",
          headline: "The modern job search: referrals, pitches and outreach",
          description: DESC,
          author: { "@type": "Organization", name: "HuntBro", url: SITE_URL },
          mainEntityOfPage: URL,
          inLanguage: "en",
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }),
      },
    ],
  }),
  component: ModernGuide,
});

function ModernGuide() {
  return (
    <div className="app-aurora min-h-screen">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-5 py-5">
        <Link to="/"><Logo /></Link>
        <Link to="/auth"><Button size="sm">Start free</Button></Link>
      </header>

      <main className="mx-auto max-w-4xl px-5 pb-20">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          The modern job search: referrals beat applications
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          <strong className="text-foreground">Short answer:</strong> the fastest path into most companies today is
          a referral or a direct pitch — not another portal application. Below is a practical playbook: how to find
          referrers, what to send them, how to follow up, and how to track it all for free.
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {[
            { icon: UserCheck, t: "Referrals skip the queue", d: "Referred candidates get a human review instead of an ATS filter — most convert to interviews at several times the rate of portal applications." },
            { icon: MessageSquare, t: "One good DM > 50 applications", d: "A short, specific message to a hiring manager or team member does what 50 portal applications can't: it starts a conversation." },
            { icon: Clock, t: "Follow-ups win offers", d: "Most 'rejections' are silence. A polite nudge after 3–4 days revives more conversations than any new application." },
            { icon: TrendingUp, t: "Track what actually works", d: "When you log every DM and referral, you can see which channel gets you replies — and double down on it." },
          ].map((c) => (
            <div key={c.t} className="rounded-xl border bg-card p-5">
              <c.icon className="h-5 w-5 text-primary" />
              <h2 className="mt-2 font-semibold">{c.t}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{c.d}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-12 text-2xl font-semibold">The 5-step modern playbook</h2>
        <ol className="mt-4 space-y-5 text-sm sm:text-base">
          <li className="rounded-xl border bg-card p-5">
            <h3 className="font-semibold">1. Pick your target list before you apply anywhere</h3>
            <p className="mt-2 text-muted-foreground">Choose 10–15 companies you actually want. Save each one in your tracker with the role, link and salary band. Mass applying to 200 random openings gets worse results than 15 focused targets.</p>
          </li>
          <li className="rounded-xl border bg-card p-5">
            <h3 className="font-semibold">2. Find one human at each company</h3>
            <p className="mt-2 text-muted-foreground">Search LinkedIn for the hiring manager, someone in the same team, an alum from your college, or a friend-of-a-friend. One warm contact is enough to start.</p>
          </li>
          <li className="rounded-xl border bg-card p-5">
            <h3 className="font-semibold">3. Send a short referral DM</h3>
            <p className="mt-2 text-muted-foreground">Three to five sentences: who you are, the exact role, why you fit, and a clear two-minute ask. HuntBro's Referral DM tool drafts this for any saved application in three tones — friendly, professional or bold.</p>
          </li>
          <li className="rounded-xl border bg-card p-5">
            <h3 className="font-semibold">4. Apply officially too — then tell your referrer</h3>
            <p className="mt-2 text-muted-foreground">Most referral programs need your application in the system. Apply through the portal, then tell your referrer so they can flag you internally.</p>
          </li>
          <li className="rounded-xl border bg-card p-5">
            <h3 className="font-semibold">5. Follow up on everything</h3>
            <p className="mt-2 text-muted-foreground">3–4 days after every DM, application and interview. One nudge, then move on. HuntBro's follow-up radar flags anything quiet for a week, so nothing slips.</p>
          </li>
        </ol>

        <h2 className="mt-12 text-2xl font-semibold">Steal these templates</h2>
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold"><Mail className="h-4 w-4 text-primary" /> Referral DM</div>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-4 font-mono text-xs">Hi Priya! I've been following Acme for a while and really like what the team is building. I'm a frontend developer currently exploring the Frontend Engineer opening — I think it's an exact fit. If you think someone like me could be a good match, I'd be grateful for a referral. I can send the job link, my resume and anything else you need. Thank you so much! — Amruth</pre>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold"><MessageSquare className="h-4 w-4 text-primary" /> Hiring-manager pitch</div>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-4 font-mono text-xs">Hi Sam, I'm applying for the Frontend Engineer role at Acme (link below). Quick pitch: I rebuilt a dashboard used by 4,000 users last year and work daily in React + TypeScript. If it's useful, I'd love 15 minutes to show how I'd approach your team's roadmap. Job link: acme.com/careers/123 — Amruth</pre>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold"><Clock className="h-4 w-4 text-primary" /> The follow-up nudge</div>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-4 font-mono text-xs">Hi Priya, just gently floating this back up — would you still be comfortable referring me for the role at Acme? Totally understand if it's not the right moment. Thanks either way!</pre>
          </div>
        </div>

        <h2 className="mt-12 text-2xl font-semibold">Frequently asked questions</h2>
        <div className="mt-4 space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="rounded-xl border bg-card p-4">
              <summary className="cursor-pointer font-medium">{f.q}</summary>
              <p className="mt-2 text-sm text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>

        <div className="mt-12 rounded-2xl border bg-card p-6 text-center sm:p-8">
          <h2 className="text-xl font-semibold sm:text-2xl">Run your modern job search free</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
            HuntBro saves jobs from any link, drafts referral DMs, reminds you to follow up, and keeps everything in your account — free, on every device.
          </p>
          <Link to="/auth" className="mt-5 inline-flex"><Button size="lg">Start free <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
        </div>
      </main>
    </div>
  );
}
