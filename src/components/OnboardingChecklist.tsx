import { useAuth } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Circle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { PushToggle } from "@/components/PushToggle";

const DISMISS_KEY = "huntbro.onboarding.dismissed";

/** First-run checklist. Auto-hides once every step is done, or when dismissed. */
export function OnboardingChecklist() {
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState<boolean>(false);

  useEffect(() => {
    setDismissed(typeof window !== "undefined" && localStorage.getItem(DISMISS_KEY) === "1");
  }, []);

  const { data } = useQuery({
    queryKey: ["onboarding-counts", user?.id],
    queryFn: async () => {
      const [jobs, resumes, saved] = await Promise.all([
        supabase.from("jobs").select("id", { count: "exact", head: true }),
        supabase.from("resumes").select("id", { count: "exact", head: true }),
        supabase.from("saved_jobs").select("id", { count: "exact", head: true }),
      ]);
      return {
        jobs: jobs.count ?? 0,
        resumes: resumes.count ?? 0,
        saved: saved.count ?? 0,
      };
    },
    enabled: !!user,
    staleTime: 30_000,
  });

  if (!user || !data || dismissed) return null;

  const steps = [
    {
      done: data.jobs > 0,
      label: "Add your first job",
      hint: "Track an application you've already sent",
      to: "/jobs/new" as const,
    },
    {
      done: data.resumes > 0,
      label: "Upload a resume",
      hint: "Attach it to applications in one click",
      to: "/resumes" as const,
    },
    {
      done: data.saved > 0,
      label: "Save a link for later",
      hint: "Paste a job URL — details fill themselves",
      to: "/saved" as const,
    },
  ];
  const complete = steps.filter((s) => s.done).length;
  if (complete === steps.length) return null;
  const next = steps.find((s) => !s.done)!;

  return (
    <section className="glass rounded-xl border p-4 relative">
      <button
        type="button"
        aria-label="Dismiss checklist"
        onClick={() => {
          localStorage.setItem(DISMISS_KEY, "1");
          setDismissed(true);
        }}
        className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h2 className="text-sm font-semibold">Get set up in 60 seconds</h2>
          <p className="text-xs text-muted-foreground">
            Step {complete + 1} of {steps.length}: {next.label}
          </p>
        </div>
        <div className="text-xs text-muted-foreground tabular-nums">
          {Math.round((complete / steps.length) * 100)}%
        </div>
      </div>
      <div className="h-1.5 w-full rounded-full bg-muted mb-3 overflow-hidden">
        <div
          className="h-full rounded-full bg-foreground transition-all"
          style={{ width: `${(complete / steps.length) * 100}%` }}
        />
      </div>
      <ul className="grid gap-2 sm:grid-cols-3">
        {steps.map((s) => (
          <li key={s.label}>
            <Link
              to={s.to}
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm transition ${
                s.done
                  ? "bg-muted/40 text-muted-foreground line-through"
                  : "hover:bg-accent"
              }`}
            >
              {s.done ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              ) : (
                <Circle className="h-4 w-4 text-muted-foreground shrink-0" />
              )}
              <span className="min-w-0">
                <span className="block truncate">{s.label}</span>
                {!s.done && (
                  <span className="block text-xs text-muted-foreground truncate">{s.hint}</span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-3 pt-3 border-t flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">Turn on notifications so you don't miss follow-ups.</span>
        <PushToggle />
      </div>
    </section>
  );
}
