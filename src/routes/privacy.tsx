import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy")({
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({
    meta: [
      { title: "Privacy Policy — Huntbro" },
      { name: "description", content: "How Huntbro handles your job-search data, resumes, and account information." },
      { property: "og:title", content: "Privacy Policy — Huntbro" },
      { property: "og:description", content: "How Huntbro handles your job-search data, resumes, and account information." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Privacy,
});

function Privacy() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-10 prose prose-neutral dark:prose-invert">
      <h1>Privacy Policy</h1>
      <p><em>Last updated: 22 July 2026</em></p>

      <h2>What we store</h2>
      <ul>
        <li>Account: email, name from your sign-in provider.</li>
        <li>Job-search data you enter: jobs, saved jobs, outreach contacts, templates, notes, reminders.</li>
        <li>Resume and cover-letter files you upload (private storage, only you can read them).</li>
        <li>Push subscription tokens (only if you opt in to notifications).</li>
      </ul>

      <h2>How we use it</h2>
      <p>Your data powers your own dashboard, analytics, and reminders. We do not sell, share, or use it to train AI models.</p>

      <h2>AI processing</h2>
      <p>When you paste a job URL or description and ask for AI extraction, that text is sent to our AI provider (Lovable AI Gateway) for a single response. It is not stored by us beyond the request.</p>

      <h2>Third parties</h2>
      <ul>
        <li>Supabase (auth, database, file storage).</li>
        <li>Lovable AI Gateway (AI extraction).</li>
        <li>Google Sign-In (only if you use it to sign in).</li>
        <li>Firecrawl (only when scraping a public job URL you provide).</li>
      </ul>

      <h2>Your rights</h2>
      <p>Delete any record from inside the app at any time. Email us to delete your account and all associated data.</p>

      <h2>Contact</h2>
      <p>Questions? Reach out via the feedback form inside the app.</p>
    </main>
  );
}
