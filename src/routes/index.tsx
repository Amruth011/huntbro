import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Briefcase,
  LineChart,
  Sparkles,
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
  Check,
  Play,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { WalkthroughPlayer, useWalkthrough } from "@/components/Walkthrough";

const SITE_URL = "https://huntbro.lovable.app";

const FAQS = [
  {
    q: "What is Huntbro?",
    a: "Huntbro is a web app that helps job seekers track every application, log emails / calls / interviews on a per-job timeline, visualize their application funnel, and benchmark expected vs offered CTC across companies.",
  },
  {
    q: "How does Huntbro work?",
    a: "Add a job (paste a URL or fill it manually), move it through stages on a Kanban board, log every interaction with timestamps, set follow-up reminders, and read your analytics — funnel, response rate, top resume versions, top sources, and salary benchmarks.",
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

const FEATURES = [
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
];

const STATS = [
  { k: "1", v: "Place for everything" },
  { k: "0", v: "Things slip through" },
  { k: "∞", v: "Applications tracked" },
  { k: "100%", v: "Yours, private" },
];

export const Route = createFileRoute("/")({
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({
    meta: [
      { title: "Huntbro — Job application tracker with timeline, funnel & salary benchmarking" },
      {
        name: "description",
        content:
          "Huntbro is a job-application tracker: per-job timeline of emails/calls/interviews, Kanban pipeline, funnel analytics, response-rate insights, resume performance, and salary (CTC) benchmarking.",
      },
      { property: "og:title", content: "Huntbro — Job application tracker with timeline, funnel & salary benchmarking" },
      { property: "og:description", content: "Track every job application. Log every interaction. See your funnel, response rate, and offered vs expected CTC." },
      { property: "og:url", content: SITE_URL + "/" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Huntbro — Job application tracker with timeline, funnel & salary benchmarking" },
      { name: "twitter:description", content: "Track every job application. Log every interaction. See your funnel, response rate, and offered vs expected CTC." },
    ],
    links: [{ rel: "canonical", href: SITE_URL + "/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: "HuntBro",
          alternateName: ["Huntbro", "Hunt Bro"],
          url: SITE_URL + "/",
          applicationCategory: "BusinessApplication",
          applicationSubCategory: "Job application tracker",
          operatingSystem: "Web browser, Android, iOS, Chrome extension",
          description:
            "HuntBro is a free job application tracker: Kanban pipeline, per-job timeline, follow-up reminders, outreach CRM with cold-mail templates, resume versions, salary benchmarking, a 1-click Chrome extension, and sync across devices with email sign-in.",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          image: SITE_URL + "/og-image.jpg",
          featureList: FEATURES.map((f) => f.title).join(", "),
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "HuntBro",
          url: SITE_URL + "/",
          logo: SITE_URL + "/icon-512.png",
        }),
      },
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
  const openWalkthrough = useWalkthrough();
  const { user, loading } = useAuth();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="app-aurora min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-40">
        <div
          className={cn(
            "mx-auto flex max-w-6xl items-center justify-between rounded-2xl px-5 transition-all duration-500 ease-out",
            scrolled
              ? "mt-2 py-2.5 glass-scrolled shadow-[0_10px_40px_-18px_rgba(0,0,0,0.18)]"
              : "mt-4 py-3 glass"
          )}
        >
          <div className="flex items-center gap-2">
            <Logo className="h-[34px] w-[34px] rounded-lg" />
            <span className="text-lg font-semibold tracking-tight">Huntbro</span>
          </div>
          <nav aria-label="Primary" className="hidden gap-7 text-sm text-muted-foreground md:flex">
            <a href="#how-it-works" className="transition hover:text-foreground">How it works</a>
            <a href="#features" className="transition hover:text-foreground">Features</a>
            <a href="#faq" className="transition hover:text-foreground">FAQ</a>
          </nav>
          {!loading && user ? (
            <Link to="/community"><Button size="sm">Open feed <ArrowRight className="ml-1.5 h-3.5 w-3.5" /></Button></Link>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/auth" className="hidden sm:block"><Button variant="ghost" size="sm">Sign in</Button></Link>
              <Link to="/auth"><Button size="sm">Get started</Button></Link>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pt-20 pb-24">
        {/* Hero */}
        <section className="relative mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full glass-subtle px-3 py-1 text-xs text-muted-foreground">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-foreground/40" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-foreground" />
            </span>
            AI-powered job extraction
          </div>
          <h1 className="text-5xl font-semibold tracking-tight md:text-7xl">
            Huntbro: the job application tracker
            <span className="block italic font-light text-muted-foreground">that keeps your whole hunt organized.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground md:text-lg">
            A job-application tracker for serious job seekers. Log every email, call, and
            interview on a per-job timeline. See your funnel, response rate, top resumes, and
            benchmark expected vs offered CTC — in one quiet dashboard.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            {!loading && user ? (
              <Link to="/dashboard">
                <Button size="lg">Go to Dashboard <ArrowRight className="ml-2 h-4 w-4" /></Button>
              </Link>
            ) : (
              <>
                <Link to="/auth">
                  <Button size="lg">Get started <ArrowRight className="ml-2 h-4 w-4" /></Button>
                </Link>
              </>
            )}
            <Button size="lg" variant="outline" onClick={openWalkthrough}>
              <Play className="mr-2 h-4 w-4" /> Watch walkthrough
            </Button>
            <Link to="/public">
              <Button size="lg" variant="ghost">Try live demo — no sign-up</Button>
            </Link>
          </div>
          <ul className="mx-auto mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {["100% free, no paywall", "No ads, data never sold", "Export your data anytime", "Anonymous community posts"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5" /> {t}
              </li>
            ))}
          </ul>
        </section>

        {/* Hero preview mock */}
        <section className="mx-auto mt-16 max-w-5xl">
          <div className="glass-strong rounded-3xl p-3 md:p-4">
            <div className="rounded-2xl glass p-5 md:p-8">
              {/* Stats strip inside mock */}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {[
                  { k: "42", v: "Applied" },
                  { k: "11", v: "Screening" },
                  { k: "5", v: "Interview" },
                  { k: "2", v: "Offer" },
                ].map((s) => (
                  <div key={s.v} className="rounded-xl glass-subtle p-4">
                    <div className="text-2xl font-semibold tracking-tight">{s.k}</div>
                    <div className="mt-0.5 text-xs uppercase tracking-wider text-muted-foreground">{s.v}</div>
                  </div>
                ))}
              </div>

              {/* Mock kanban + timeline */}
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {["Applied", "Screening", "Interview"].map((col, ci) => (
                  <div key={col} className="rounded-xl glass-subtle p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{col}</span>
                      <span className="text-xs text-muted-foreground">{[12, 6, 3][ci]}</span>
                    </div>
                    <div className="space-y-2">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="rounded-lg glass p-3">
                          <div className="text-sm font-medium">{["Senior PM", "Staff Eng", "Designer", "Frontend", "Data Sci", "DevRel", "PMM", "Founder AE", "Recruiter"][ci * 3 + i]}</div>
                          <div className="mt-0.5 text-xs text-muted-foreground">{["Linear", "Stripe", "Vercel", "Figma", "Notion", "Loom", "Cursor", "Replit", "Plaid"][ci * 3 + i]}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="mt-3 text-center text-xs text-muted-foreground">A glimpse of your dashboard.</p>
        </section>

        {/* Stats */}
        <section className="mt-24">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.v} className="rounded-2xl glass p-6 text-center">
                <div className="text-3xl font-semibold tracking-tight md:text-4xl">{s.k}</div>
                <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">{s.v}</div>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="mt-28 scroll-mt-24">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Process</span>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">How Huntbro works</h2>
            <p className="mt-3 text-muted-foreground">
              From the first application to a signed offer — every step is tracked, timestamped, and analyzed.
            </p>
          </div>
          <div className="mx-auto mt-8 max-w-4xl">
            <WalkthroughPlayer />
          </div>
          <ol className="mt-12 grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="group relative rounded-2xl glass p-6 transition hover:-translate-y-0.5">
                <div className="mb-4 flex items-center justify-between">
                  <div className="grid h-10 w-10 place-items-center rounded-xl glass-subtle">
                    <s.icon className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-mono text-muted-foreground">0{i + 1}</span>
                </div>
                <h3 className="text-base font-semibold tracking-tight">{s.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Browser extension */}
        <section id="extension" className="mt-28 scroll-mt-24">
          <div className="glass-strong mx-auto max-w-3xl rounded-3xl p-6 md:p-8">
            <h2 className="text-2xl font-semibold md:text-3xl">Save jobs from any site in one click</h2>
            <p className="mt-2 text-sm text-muted-foreground">Free browser extension for Chrome, Brave, Edge, Opera and Arc on computers. Phones: use paste-a-link inside HuntBro.</p>
            <ol className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
              {["Download and unzip the file", "Open chrome://extensions and turn on Developer mode", "Click Load unpacked and pick the unzipped folder"].map((t, i) => (
                <li key={t} className="rounded-2xl glass p-4"><span className="font-semibold">Step {i + 1}.</span> {t}</li>
              ))}
            </ol>
            <a href="/huntbro-extension.zip" download className="mt-5 inline-block">
              <Button size="lg">Download extension (free)</Button>
            </a>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mt-28 scroll-mt-24">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Features</span>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">Everything in one job-hunt dashboard</h2>
            <p className="mt-3 text-muted-foreground">Quiet, deliberate, and built around the rituals of a serious job hunt.</p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.title} className="group rounded-2xl glass p-6 transition hover:-translate-y-0.5">
                <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl glass-subtle">
                  <f.icon className="h-4 w-4" />
                </div>
                <h3 className="text-base font-semibold tracking-tight">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mt-28 scroll-mt-24">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">FAQ</span>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">Frequently asked questions</h2>
          </div>
          <div className="mx-auto mt-10 max-w-3xl space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="group rounded-2xl glass p-5 transition open:p-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium">
                  <span itemProp="name">{f.q}</span>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full glass-subtle text-lg leading-none transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final CTA — borderless, fades into background */}
        <section className="mt-28">
          <div className="relative px-6 py-16 text-center md:py-24">
            <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-px max-w-md bg-gradient-to-r from-transparent via-border to-transparent" />
            <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">
              Stop losing track.
              <span className="block italic font-light text-muted-foreground">Start landing offers.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
              Join Huntbro and turn a chaotic spreadsheet into a calm, measurable pipeline.
            </p>
            <div className="mt-8 flex justify-center">
              {!loading && user ? (
                <Link to="/community"><Button size="lg">Open HuntBro <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
              ) : (
                <Link to="/auth"><Button size="lg">Get started <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-6 pb-10 pt-6">
        <div className="flex flex-col items-center justify-between gap-4 px-2 py-5 text-sm text-muted-foreground md:flex-row">
          <div className="flex items-center gap-2">
            <Logo className="h-[25px] w-[25px] rounded-md" />
            <span className="font-medium text-foreground">Huntbro</span>
            <span>· © {new Date().getFullYear()}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#how-it-works" className="hover:text-foreground">How it works</a>
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
            <Link to="/job-application-tracker" className="hover:text-foreground">Guide</Link>
            <Link to="/free-job-tracker" className="hover:text-foreground">Free job tracker</Link>
            <Link to="/modern-job-search-guide" className="hover:text-foreground">Modern job search</Link>
            <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link to="/terms" className="hover:text-foreground">Terms</Link>
          </div>

        </div>
      </footer>

    </div>
  );
}
