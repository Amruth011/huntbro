import { createFileRoute, Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  Briefcase,
  LineChart,
  Sparkles,
  Target,
  ArrowRight,
  Clock,
  Kanban,
  Bell,
  Bookmark,
  FileText,
  DollarSign,
  Mail,
  Users,
  Zap,
} from "lucide-react";

const SITE_URL = "https://huntbro.lovable.app";

const FAQS = [
  {
    q: "What is Huntbro?",
    a: "Huntbro is a free web app that helps job seekers track every application, log emails / calls / interviews on a per-job timeline, visualize their application funnel, and benchmark expected vs offered CTC across companies.",
  },
  {
    q: "How does Huntbro work?",
    a: "Add a job (paste a URL or fill it manually), move it through stages on a Kanban board, log every interaction with timestamps, set follow-up reminders, and read your analytics — funnel, response rate, top resume versions, top sources, and salary benchmarks.",
  },
  {
    q: "Is Huntbro free?",
    a: "Yes. The core application tracker, timeline, analytics, and salary benchmarking are free to use with an account.",
  },
  {
    q: "Does Huntbro auto-apply to jobs for me?",
    a: "No. Huntbro is a tracker and analytics tool — you apply yourself, and Huntbro keeps the full record and surfaces what is working.",
  },
  {
    q: "Can Huntbro extract job details from a URL?",
    a: "Yes. Paste a job link and Huntbro fills in role, company, location, and source automatically.",
  },
  {
    q: "Does Huntbro benchmark salaries?",
    a: "Yes. Track expected vs offered CTC per role and level, and see which companies pay above or below your personal market.",
  },
  {
    q: "Is my job-hunt data private?",
    a: "Yes. Every user only sees their own data — row-level security is enforced on every table in the database.",
  },
];

const STEPS = [
  { icon: Sparkles, title: "Add a job", desc: "Paste a job URL or fill in role, company, source, and CTC manually." },
  { icon: Kanban, title: "Track on a Kanban board", desc: "Move cards through Applied → Screening → Interview → Offer." },
  { icon: Clock, title: "Log every interaction", desc: "Record emails, calls, interviews, and notes on a per-job timeline with timestamps." },
  { icon: Bell, title: "Set follow-up reminders", desc: "Daily, weekly, or monthly nudges so nothing falls through the cracks." },
  { icon: FileText, title: "Attach resume versions", desc: "Tag which resume you used so Huntbro can rank what is actually getting replies." },
  { icon: DollarSign, title: "Benchmark your offers", desc: "Compare expected vs offered CTC per role, level, and company." },
];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Huntbro — Job application tracker with timeline, funnel & salary benchmarking" },
      {
        name: "description",
        content:
          "Huntbro is a free job-application tracker: per-job timeline of emails/calls/interviews, Kanban pipeline, funnel analytics, response-rate insights, resume performance, and salary (CTC) benchmarking.",
      },
      { property: "og:title", content: "Huntbro — Job application tracker with timeline, funnel & salary benchmarking" },
      { property: "og:description", content: "Track every job application. Log every interaction. See your funnel, response rate, and offered vs expected CTC." },
      { property: "og:url", content: SITE_URL + "/" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: SITE_URL + "/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "HowTo",
          name: "How to track your job hunt with Huntbro",
          description: "Track applications, log interactions, and benchmark offers in Huntbro.",
          step: STEPS.map((s, i) => ({
            "@type": "HowToStep",
            position: i + 1,
            name: s.title,
            text: s.desc,
          })),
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
  component: Landing,
});

function Landing() {
  const { user, loading } = useAuth();

  return (
    <div className="min-h-screen" style={{ background: "var(--gradient-hero)" }}>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-md bg-primary text-primary-foreground">
            <Target className="h-4 w-4" />
          </div>
          <span className="text-lg font-semibold tracking-tight">Huntbro</span>
        </div>
        <nav aria-label="Primary" className="hidden gap-6 text-sm text-muted-foreground md:flex">
          <a href="#how-it-works" className="hover:text-foreground">How it works</a>
          <a href="#features" className="hover:text-foreground">Features</a>
          <a href="#faq" className="hover:text-foreground">FAQ</a>
        </nav>
        {!loading && user ? (
          <Link to="/dashboard"><Button variant="ghost" size="sm">Dashboard</Button></Link>
        ) : (
          <Link to="/auth"><Button variant="ghost" size="sm">Sign in</Button></Link>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-6 pt-16 pb-24">
        <section className="mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1 text-xs text-muted-foreground">
            <Sparkles className="h-3 w-3 text-primary" />
            AI-powered job extraction
          </div>
          <h1 className="text-5xl font-bold tracking-tight md:text-6xl">
            Your job hunt,
            <span className="block text-primary">finally organized.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Huntbro is a free job-application tracker for serious job seekers. Log every email, call, and
            interview on a per-job timeline. See your application funnel, response rate, top resumes, and
            benchmark expected vs offered CTC — all in one dashboard.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            {!loading && user ? (
              <Link to="/dashboard">
                <Button size="lg" style={{ boxShadow: "var(--shadow-glow)" }}>
                  Go to Dashboard <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <Link to="/auth">
                <Button size="lg" style={{ boxShadow: "var(--shadow-glow)" }}>
                  Get started — free
                </Button>
              </Link>
            )}
          </div>
        </section>

        <section id="how-it-works" className="mt-24 scroll-mt-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight">How Huntbro works</h2>
            <p className="mt-3 text-muted-foreground">
              From the first application to a signed offer — every step is tracked, timestamped, and analyzed.
            </p>
          </div>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-xl border border-border bg-card p-6">
                <div className="mb-3 flex items-center gap-2 text-xs font-medium text-primary">
                  <s.icon className="h-4 w-4" /> Step {i + 1}
                </div>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="features" className="mt-24 scroll-mt-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight">Everything in one job-hunt dashboard</h2>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              { icon: Zap, title: "Quick save from any link", desc: "Paste a job URL on the dashboard — saved in one click, complete it later." },
              { icon: Sparkles, title: "Extract from any link", desc: "AI fills in role, company, location, and source from a pasted job URL." },
              { icon: Kanban, title: "Kanban pipeline", desc: "Applied → Screening → Interview → Offer. Move cards as you progress." },
              { icon: Clock, title: "Per-job timeline", desc: "Log every email, call, and interview with timestamps. See the full story per role." },
              { icon: Users, title: "Outreach + Cold mail", desc: "Track each contact you reach out to with the cold mail you sent and its status — all on one card." },
              { icon: Mail, title: "Reusable templates", desc: "Save cold-mail and follow-up templates with {company}, {name}, {role} placeholders that auto-fill." },
              { icon: LineChart, title: "Funnel & response rate", desc: "See conversion at every stage, average time-to-reply, and where things stall." },
              { icon: FileText, title: "Resume performance", desc: "Rank resume versions and sources (LinkedIn, Indeed, referral) by reply rate." },
              { icon: DollarSign, title: "Salary benchmarking", desc: "Expected vs offered CTC per role and level. See who pays above your market." },
              { icon: Bell, title: "Follow-up reminders", desc: "Daily, weekly, or monthly nudges on every open application." },
              { icon: Bookmark, title: "Saved jobs", desc: "Stash links and titles to apply to later, with optional reminders." },
              { icon: Briefcase, title: "Private by default", desc: "Row-level security — only you can read your own applications." },
            ].map((f) => (
              <article key={f.title} className="rounded-xl border border-border bg-card p-6">
                <f.icon className="mb-4 h-5 w-5 text-primary" />
                <h3 className="font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="faq" className="mt-24 scroll-mt-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight">Frequently asked questions</h2>
          </div>
          <div className="mx-auto mt-10 max-w-3xl space-y-4">
            {FAQS.map((f) => (
              <details key={f.q} className="group rounded-xl border border-border bg-card p-5 open:bg-card">
                <summary className="cursor-pointer list-none text-base font-medium">
                  <span itemProp="name">{f.q}</span>
                </summary>
                <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
