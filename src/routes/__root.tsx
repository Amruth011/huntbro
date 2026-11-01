import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthProvider } from "@/lib/auth";
import { Toaster } from "@/components/ui/sonner";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-4xl font-bold text-foreground">404 — Page not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  const err = error instanceof Error ? error : new Error(String(error));
  console.error(err);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(err, { boundary: "tanstack_root_error_component" });
  }, [err]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold text-foreground">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">Try refreshing or head back home.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >Try again</button>
          <a href="/" className="rounded-md border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-accent">Go home</a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Huntbro — Track every job application, interview & offer" },
      { name: "description", content: "Huntbro is the job hunt command center: track applications, log every email/call/interview on a per-job timeline, see your application funnel, response rate, best resumes, and benchmark expected vs offered CTC." },
      { name: "keywords", content: "job application tracker, job hunt CRM, interview tracker, application funnel, response rate, salary benchmark, CTC tracker, resume performance" },
      { name: "author", content: "Huntbro" },
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1" },
      { name: "google-site-verification", content: "sB44dKQBHCd4xEUFek_7K3OZWHy3nkfqd7VkTooNr08" },
      { property: "og:title", content: "Huntbro — Track every job application, interview & offer" },
      { property: "og:description", content: "Huntbro is the job hunt command center: track applications, log every email/call/interview on a per-job timeline, see your application funnel, response rate, best resumes, and benchmark expected vs offered CTC." },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Huntbro" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Huntbro — Track every job application, interview & offer" },
      { name: "twitter:description", content: "Huntbro is the job hunt command center: track applications, log every email/call/interview on a per-job timeline, see your application funnel, response rate, best resumes, and benchmark expected vs offered CTC." },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/83444aa8-f92a-4270-a319-12c2193e3a28" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/83444aa8-f92a-4270-a319-12c2193e3a28" },
      { name: "theme-color", content: "#fbfbfb" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "apple-mobile-web-app-title", content: "Huntbro" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: "Huntbro",
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web",
          description: "Job application tracker with per-job timeline, application funnel analytics, response-rate insights, and salary benchmarking.",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          featureList: [
            "Per-job timeline of emails, calls and interviews",
            "Application funnel chart and conversion rates",
            "Response rate and average time-to-reply",
            "Best-performing resume versions",
            "Top sources (LinkedIn, Indeed, referrals, etc.)",
            "Salary benchmarking: expected vs offered CTC",
            "Kanban board and reminders",
          ],
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [
            { "@type": "Question", name: "What is Huntbro?", acceptedAnswer: { "@type": "Answer", text: "Huntbro is a job hunting tracker that logs every application, interview and offer with a per-job timeline, funnel analytics, and salary benchmarking." } },
            { "@type": "Question", name: "Can I track interviews and follow-ups?", acceptedAnswer: { "@type": "Answer", text: "Yes. Every job has a timeline where you log emails, calls, interviews, offers and notes with timestamps." } },
            { "@type": "Question", name: "Does Huntbro benchmark salaries?", acceptedAnswer: { "@type": "Answer", text: "Yes. Track expected versus offered CTC per role and see which companies pay above or below your personal market." } },
          ],
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Huntbro",
          url: "https://huntbro.lovable.app",
          description: "Job application tracker with per-job timeline, funnel analytics, resume performance, and salary benchmarking.",
          inLanguage: "en",
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Huntbro",
          url: "https://huntbro.lovable.app",
          logo: "https://huntbro.lovable.app/apple-touch-icon.png",
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <HeadContent />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&family=Figtree:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Outlet />
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}
