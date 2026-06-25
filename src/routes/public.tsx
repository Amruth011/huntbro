import { createFileRoute, Link } from "@tanstack/react-router";
import { OpportunityDashboard, type Opportunity } from "@/components/OpportunityDashboard";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/public")({
  head: () => ({
    meta: [
      { title: "Public demo — Huntbro" },
      { name: "description", content: "A public demo of the opportunity tracking dashboard built with Lovable." },
    ],
  }),
  component: PublicDemo,
  errorComponent: () => (
    <div className="p-6 text-center text-destructive">Error loading demo</div>
  ),
});

const now = Date.now();
const day = 24 * 60 * 60 * 1000;

const DEMO: Opportunity[] = [
  { id: "1", title: "Software Engineer @ Acme", url: "https://example.com/acme", source: "LinkedIn", status: "Applied", category: "Full-time", created_at: new Date(now - 1 * day).toISOString() },
  { id: "2", title: "Data Analyst @ Globex", url: "https://example.com/globex", source: "Indeed", status: "Screening", category: "Full-time", created_at: new Date(now - 3 * day).toISOString() },
  { id: "3", title: "Frontend Intern @ Initech", url: "https://example.com/initech", source: "Referral", status: "Interview R1", category: "Internship", created_at: new Date(now - 6 * day).toISOString() },
  { id: "4", title: "ML Engineer @ Hooli", url: "https://example.com/hooli", source: "Company Site", status: "Interview R2", category: "Full-time", created_at: new Date(now - 10 * day).toISOString() },
  { id: "5", title: "Backend Contractor @ Soylent", url: "https://example.com/soylent", source: "Other", status: "Offer", category: "Contract", created_at: new Date(now - 14 * day).toISOString() },
  { id: "6", title: "Product Designer @ Pied Piper", url: "https://example.com/pp", source: "LinkedIn", status: "Rejected — R1", category: "Full-time", created_at: new Date(now - 20 * day).toISOString() },
  { id: "7", title: "DevOps Trainee @ Massive Dynamic", url: "https://example.com/md", source: "Campus / College", status: "Applied", category: "Training", created_at: new Date(now - 25 * day).toISOString() },
  { id: "8", title: "Mobile Engineer @ Stark Industries", url: "https://example.com/stark", source: "Naukri", status: "Screening", category: "Full-time", created_at: new Date(now - 30 * day).toISOString() },
];

function PublicDemo() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">Public demo</h1>
          <Button asChild variant="outline" size="sm">
            <Link to="/">Back to home</Link>
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          This is a demo of an opportunity tracking dashboard built with Lovable.
          The data below is hard-coded — your real applications are private and require sign-in.
        </p>
      </header>

      <OpportunityDashboard opportunities={DEMO} readOnly />
    </div>
  );
}
