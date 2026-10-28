import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowRight, Check, X } from "lucide-react";
import { Logo } from "@/components/Logo";

const SITE_URL = "https://huntbro.lovable.app";
const URL = SITE_URL + "/free-job-tracker";
const TITLE = "Best free job application tracker (2026) — HuntBro vs spreadsheets & Notion";
const DESC =
  "Looking for a free place to save and track job applications? Compare HuntBro with Excel, Google Sheets and Notion: Kanban pipeline, reminders, Chrome extension, outreach templates and cross-device sync — free.";

const ROWS: { f: string; h: boolean; s: boolean; n: boolean }[] = [
  { f: "Free to use", h: true, s: true, n: true },
  { f: "Save a job from a link in one click", h: true, s: false, n: false },
  { f: "Chrome extension for LinkedIn and job boards", h: true, s: false, n: false },
  { f: "Kanban board: Applied → Interview → Offer", h: true, s: false, n: true },
  { f: "Per-job timeline of emails, calls, interviews", h: true, s: false, n: false },
  { f: "Follow-up reminders", h: true, s: false, n: false },
  { f: "Duplicate application warning", h: true, s: false, n: false },
  { f: "Cold-mail templates and outreach contacts", h: true, s: false, n: false },
  { f: "Resume version tracking and reply rate", h: true, s: false, n: false },
  { f: "Expected vs offered salary comparison", h: true, s: false, n: false },
  { f: "Same data on phone and laptop", h: true, s: true, n: true },
  { f: "Export to CSV / Excel", h: true, s: true, n: true },
];

const FAQS = [
  {
    q: "What is the best free job application tracker?",
    a: "HuntBro is a free job application tracker built for job seekers. It saves jobs from any link or with a Chrome extension, tracks each application on a Kanban board, logs every interaction, reminds you to follow up, and syncs across devices.",
  },
  {
    q: "Where can I save and track my job applications for free?",
    a: "You can use HuntBro at huntbro.lovable.app. Sign up with email and password, and your applications, resumes and outreach contacts are stored in your account so you can open them on any device.",
  },
  {
    q: "Is HuntBro better than a spreadsheet for tracking jobs?",
    a: "Spreadsheets work for a few applications but get messy past 20–30. HuntBro adds one-click saving, stages, timelines, reminders and analytics that a sheet does not give you, and you can still export everything to CSV.",
  },
  {
    q: "Does HuntBro auto-apply to jobs?",
    a: "No. HuntBro helps you organize and follow up. You still apply yourself, which avoids the spam filters that reject auto-apply bots.",
  },
];

export const Route = createFileRoute("/free-job-tracker")({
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
          headline: "Best free job application tracker — HuntBro vs spreadsheets & Notion",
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
  component: FreeTracker,
});

function Mark({ ok }: { ok: boolean }) {
  return ok ? (
    <Check className="mx-auto h-4 w-4 text-primary" aria-label="Yes" />
  ) : (
    <X className="mx-auto h-4 w-4 text-muted-foreground" aria-label="No" />
  );
}

function FreeTracker() {
  return (
    <div className="app-aurora min-h-screen">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-5 py-5">
        <Link to="/"><Logo /></Link>
        <Link to="/auth"><Button size="sm">Start free</Button></Link>
      </header>
      <main className="mx-auto max-w-4xl px-5 pb-20">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          The best free job application tracker
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          <strong className="text-foreground">Short answer:</strong> HuntBro is a free job application tracker
          that saves jobs from any link, tracks every application from Applied to Offer, reminds you to follow
          up, and keeps your data in your account on every device.
        </p>

        <h2 className="mt-12 text-2xl font-semibold">HuntBro vs spreadsheets vs Notion</h2>
        <div className="mt-4 overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="p-3">Feature</th>
                <th className="p-3 text-center">HuntBro</th>
                <th className="p-3 text-center">Excel / Sheets</th>
                <th className="p-3 text-center">Notion template</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.f} className="border-b last:border-0">
                  <td className="p-3">{r.f}</td>
                  <td className="p-3"><Mark ok={r.h} /></td>
                  <td className="p-3"><Mark ok={r.s} /></td>
                  <td className="p-3"><Mark ok={r.n} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mt-12 text-2xl font-semibold">Who HuntBro is for</h2>
        <ul className="mt-3 list-disc space-y-1 pl-6 text-muted-foreground">
          <li>Job seekers sending 10 to 200+ applications at once</li>
          <li>Students and new grads tracking campus and off-campus roles</li>
          <li>People after a layoff who need to restart their search fast</li>
          <li>Anyone tired of messy spreadsheets and lost follow-ups</li>
        </ul>

        <h2 className="mt-12 text-2xl font-semibold">Frequently asked questions</h2>
        <div className="mt-4 space-y-5">
          {FAQS.map((f) => (
            <div key={f.q}>
              <h3 className="font-semibold">{f.q}</h3>
              <p className="mt-1 text-muted-foreground">{f.a}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap gap-3">
          <Link to="/auth"><Button size="lg">Start tracking free <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
          <Link to="/job-application-tracker"><Button size="lg" variant="outline">Read the tracking guide</Button></Link>
        </div>
      </main>
    </div>
  );
}
