import { Link } from "@tanstack/react-router";
import { ArrowRight, Lightbulb, TrendingUp, AlertTriangle, Info, CircleAlert } from "lucide-react";
import { buildInsights, type Insight } from "@/lib/insights";
import type { Job } from "@/lib/jobs-shared";

const toneStyles: Record<Insight["tone"], { ring: string; icon: typeof Info; iconClass: string }> = {
  good: { ring: "border-l-[3px] border-l-emerald-500/70", icon: TrendingUp, iconClass: "text-emerald-500" },
  warn: { ring: "border-l-[3px] border-l-amber-500/70", icon: AlertTriangle, iconClass: "text-amber-500" },
  bad: { ring: "border-l-[3px] border-l-rose-500/70", icon: CircleAlert, iconClass: "text-rose-500" },
  info: { ring: "border-l-[3px] border-l-sky-500/70", icon: Info, iconClass: "text-sky-500" },
};

/** Prescriptive takeaways derived from application data — what to do, not just what happened. */
export function InsightsPanel({ jobs, limit = 5 }: { jobs: Job[]; limit?: number }) {
  const insights = buildInsights(jobs).slice(0, limit);

  return (
    <section className="glass rounded-xl border p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Lightbulb className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold">What to do next</h2>
        {insights.length > 0 && (
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">{insights.length} insight{insights.length === 1 ? "" : "s"}</span>
        )}
      </div>

      {insights.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {jobs.length === 0
            ? "Add a few applications and Huntbro will start telling you which channels and resumes actually work."
            : "Nothing urgent right now — your pipeline looks healthy. Keep applying and check back."}
        </p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {insights.map((i) => {
            const t = toneStyles[i.tone];
            const Icon = t.icon;
            return (
              <li key={i.id} className={`rounded-lg border bg-card/60 p-3 ${t.ring}`}>
                <div className="flex items-start gap-2">
                  <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${t.iconClass}`} />
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium leading-snug">{i.headline}</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">{i.detail}</p>
                    {i.action && (
                      <Link
                        to={i.action.to}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        {i.action.label}
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
