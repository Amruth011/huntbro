import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/Logo";

const SITE_URL = "https://huntbro.lovable.app";

export const Route = createFileRoute("/job-application-tracker")({
  head: () => ({
    meta: [
      { title: "How to track job applications — a practical guide — Huntbro" },
      {
        name: "description",
        content:
          "A practical guide to tracking job applications: what to record per application, how to manage follow-ups, and how to review what's working — using Huntbro's job application tracker.",
      },
      { property: "og:title", content: "How to track job applications — a practical guide — Huntbro" },
      {
        property: "og:description",
        content:
          "What to record per application, how to manage follow-ups, and how to review what's working in your job hunt.",
      },
      { property: "og:url", content: SITE_URL + "/job-application-tracker" },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: SITE_URL + "/job-application-tracker" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Article",
          headline: "How to track job applications — a practical guide",
          description:
            "A practical guide to organizing job applications, recording interactions, managing follow-ups, and reviewing outcomes.",
          author: { "@type": "Organization", name: "Huntbro", url: SITE_URL },
          inLanguage: "en",
        }),
      },
    ],
  }),
  component: Guide,
});

function Guide() {
  return (
    <div className="app-aurora min-h-screen">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 pt-6">
        <Link to="/" className="flex items-center gap-2">
          <Logo className="h-[30px] w-[30px] rounded-lg" />
          <span className="text-lg font-semibold tracking-tight">Huntbro</span>
        </Link>
        <Link to="/auth">
          <Button size="sm">Get started</Button>
        </Link>
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-24 pt-14">
        <article className="prose prose-neutral dark:prose-invert max-w-none">
          <h1>How to track job applications — a practical guide</h1>
          <p className="lead">
            Once you're past a handful of applications, memory stops working. Which version of your
            resume went to which company? Who did you follow up with, and when? A simple, consistent
            tracking habit answers all of that — and tells you what's actually getting replies.
          </p>

          <h2>1. Record every application the moment you apply</h2>
          <p>
            The biggest tracking failure is delay. If you plan to "add it later," you won't. Capture
            the role, company, source (LinkedIn, Indeed, referral, company site), and date applied
            immediately. In Huntbro you can paste the job URL on the dashboard and it fills in the
            role, company, location, and source for you — or use the browser extension to save a job
            in one click while you're reading it.
          </p>

          <h2>2. Move each application through a pipeline</h2>
          <p>
            Give every application a stage: Applied → Screening → Interview → Offer (or Rejected).
            A Kanban board makes the state of your whole hunt visible at a glance — you'll instantly
            see if everything is stuck at "Applied" (a sourcing problem) or stalling after
            interviews (a preparation problem).
          </p>

          <h2>3. Log every interaction on a per-job timeline</h2>
          <p>
            Recruiter emails, phone screens, interview rounds, thank-you notes — record each one
            with a timestamp on the job's timeline. When a recruiter calls three weeks later, you'll
            have the full story in front of you instead of scrambling through your inbox.
          </p>

          <h2>4. Set follow-up reminders</h2>
          <p>
            Most applications don't get a reply, and polite follow-ups genuinely work. Set a
            reminder on every open application — daily, weekly, or monthly — so nothing quietly
            dies of neglect. If a role has sat untouched for a month, treat it as ghosted and move
            on; Huntbro flags stale applications automatically at 30 days.
          </p>

          <h2>5. Tag which resume you used</h2>
          <p>
            If you tailor your resume per role (you should), note which version went where. Over
            time this tells you which version actually earns replies — data, not guesswork.
          </p>

          <h2>6. Review your funnel weekly</h2>
          <p>
            Once a week, look at the numbers: how many applications, what response rate, which
            sources convert best, and how long replies take. If referrals outperform cold
            applications 5-to-1, spend your energy there. Huntbro's analytics page shows your
            funnel, response rate, best-performing resumes, top sources, and salary benchmarks
            (expected vs offered CTC) automatically from the data you've logged.
          </p>

          <h2>7. Track outreach alongside applications</h2>
          <p>
            Cold emails and LinkedIn messages to hiring managers are applications too. Keep them in
            the same system with the contact, the message you sent, and its status, so you never
            double-message someone or lose a warm thread.
          </p>

          <h2>The short version</h2>
          <p>
            Capture instantly, keep one pipeline, log every touchpoint, remind yourself to follow
            up, and review the funnel weekly. That's the whole system — the tool just makes it
            effortless.
          </p>
        </article>

        <div className="mt-12 flex flex-wrap items-center gap-3 rounded-2xl glass p-6">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Try it with your own hunt</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Huntbro is free and private by default — only you can see your applications.
            </p>
          </div>
          <Link to="/auth">
            <Button>
              Start tracking <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
          <Link to="/public" className="text-sm text-primary hover:underline">
            or see the live demo
          </Link>
        </div>
      </main>
    </div>
  );
}
