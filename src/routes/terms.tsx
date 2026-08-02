import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/terms")({
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({
    meta: [
      { title: "Terms of Service — Huntbro" },
      { name: "description", content: "The rules for using Huntbro, plainly stated." },
      { property: "og:title", content: "Terms of Service — Huntbro" },
      { property: "og:description", content: "The rules for using Huntbro, plainly stated." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Terms,
});

function Terms() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-10 prose prose-neutral dark:prose-invert">
      <h1>Terms of Service</h1>
      <p><em>Last updated: 22 July 2026</em></p>

      <h2>Using Huntbro</h2>
      <p>Huntbro is a personal job-search tracker. Use it for your own applications. Don't scrape it, resell it, or use it to spam recruiters.</p>

      <h2>Your account</h2>
      <p>You are responsible for what you put in your account. Don't upload other people's resumes without permission. Don't store data that violates law.</p>

      <h2>Fair use of AI</h2>
      <p>AI extraction, scraping, and background agents are rate-limited per user per day to keep the service fast for everyone. Abuse (automated scripts, shared accounts, deliberate over-use) can result in your account being paused.</p>

      <h2>Availability</h2>
      <p>Huntbro is provided as-is. We aim for high uptime but do not guarantee it. Back up anything critical.</p>

      <h2>Termination</h2>
      <p>You can delete your account any time. We may suspend accounts that abuse the service or violate these terms.</p>

      <h2>Changes</h2>
      <p>We may update these terms; material changes will be announced in-app.</p>
    </main>
  );
}
