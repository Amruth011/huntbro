import { createFileRoute, Link } from "@tanstack/react-router";
import { OpportunityDashboard, type Opportunity } from "@/components/OpportunityDashboard";
import { Button } from "@/components/ui/button";
import { PipelineFunnel } from "@/components/PipelineFunnel";
import { AtsMatcher } from "@/components/AtsMatcher";
import { OfferComparator } from "@/components/OfferComparator";
import type { Job } from "@/lib/jobs-shared";

export const Route = createFileRoute("/public")({
  head: () => ({
    meta: [
      { title: "Huntbro job application tracker demo — Huntbro" },
      { name: "description", content: "A read-only demo of Huntbro's job application tracker: sample applications on a Kanban pipeline with statuses, sources, and categories. Your real data stays private behind sign-in." },
      { property: "og:title", content: "Huntbro job application tracker demo — Huntbro" },
      { property: "og:description", content: "See Huntbro's job application tracker in action with sample applications — no sign-up needed." },
      { property: "og:url", content: "https://huntbro.lovable.app/public" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://huntbro.lovable.app/public" }],
  }),
  component: PublicDemo,
  errorComponent: () => (
    <div className="p-6 text-center text-destructive">Error loading demo</div>
  ),
});

const now = Date.now();
const day = 24 * 60 * 60 * 1000;

const DEMO: Opportunity[] = [
  { id: "1", role: "Software Engineer", company: "Acme", url: "https://example.com/acme", source: "LinkedIn", status: "Applied", category: "Full-time", created_at: new Date(now - 1 * day).toISOString() },
  { id: "2", role: "Data Analyst", company: "Globex", url: "https://example.com/globex", source: "Indeed", status: "Screening", category: "Full-time", created_at: new Date(now - 3 * day).toISOString() },
  { id: "3", role: "Frontend Intern", company: "Initech", url: "https://example.com/initech", source: "Referral", status: "Interview R1", category: "Internship", created_at: new Date(now - 6 * day).toISOString() },
  { id: "4", role: "ML Engineer", company: "Hooli", url: "https://example.com/hooli", source: "Company Site", status: "Interview R2", category: "Full-time", created_at: new Date(now - 10 * day).toISOString() },
  { id: "5", role: "Backend Contractor", company: "Soylent", url: "https://example.com/soylent", source: "Other", status: "Offer", category: "Contract", created_at: new Date(now - 14 * day).toISOString() },
  { id: "6", role: "Product Designer", company: "Pied Piper", url: "https://example.com/pp", source: "LinkedIn", status: "Rejected — R1", category: "Full-time", created_at: new Date(now - 20 * day).toISOString() },
  { id: "7", role: "DevOps Trainee", company: "Massive Dynamic", url: "https://example.com/md", source: "Campus / College", status: "Applied", category: "Training", created_at: new Date(now - 25 * day).toISOString() },
  { id: "8", role: "Mobile Engineer", company: "Stark Industries", url: "https://example.com/stark", source: "Naukri", status: "Screening", category: "Full-time", created_at: new Date(now - 30 * day).toISOString() },
];

function PublicDemo() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">Huntbro job application tracker demo</h1>
          <Button asChild variant="outline" size="sm">
            <Link to="/">Back to home</Link>
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Explore HuntBro with sample applications — nothing here is saved.
          Your real applications stay private behind sign-in.
        </p>
      </header>

      <PipelineFunnel jobs={DEMO as unknown as Job[]} />
      <OpportunityDashboard opportunities={DEMO} readOnly />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
        <p className="text-sm">Got two offers? Compare pay, perks and commute side by side.</p>
        <OfferComparator jobs={DEMO as unknown as Job[]} />
      </div>
      <AtsMatcher resumes={[{ id: "demo", name: "Sample resume", content_text: "Software engineer with 3 years of React, TypeScript and Node.js. Built REST APIs, CI/CD pipelines and AWS Lambda services. Strong in system design and SQL." }]} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
        <p className="text-sm">Like it? Track your own job hunt free — no paywall, export anytime.</p>
        <Button asChild><Link to="/auth">Sign up free</Link></Button>
      </div>
    </div>
  );
}
