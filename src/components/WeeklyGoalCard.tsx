import { useEffect, useMemo, useState } from "react";
import { Target, Pencil, Check, Flame, Copy } from "lucide-react";
import { toast } from "sonner";
import { buildWeeklyDigest } from "@/lib/weekly-digest";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import type { Job } from "@/lib/jobs-shared";
import { weekProgress, weekStreak, bestApplyWeekday, responseRateBySource, getGoal, setGoal, DEFAULT_GOAL, GOAL_MAX } from "@/lib/weekly-goal";
import { cn } from "@/lib/utils";

function Ring({ pct, done }: { pct: number; done: boolean }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0" role="img" aria-label={`${pct}% of weekly goal`}>
      <circle cx="40" cy="40" r={r} fill="none" stroke="var(--muted)" strokeWidth="7" />
      <circle
        cx="40" cy="40" r={r} fill="none"
        stroke={done ? "var(--status-offer)" : "var(--primary)"}
        strokeWidth="7" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)}
        transform="rotate(-90 40 40)"
        style={{ transition: "stroke-dashoffset 0.5s ease" }}
      />
      <text x="40" y="45" textAnchor="middle" className="fill-foreground text-[15px] font-semibold">{pct}%</text>
    </svg>
  );
}

export function WeeklyGoalCard({ jobs }: { jobs: Job[] }) {
  const { user } = useAuth();
  const [goal, setGoalState] = useState<number>(DEFAULT_GOAL);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("10");

  useEffect(() => { setGoalState(getGoal(user?.id)); }, [user?.id]);

  const progress = useMemo(() => weekProgress(jobs, goal, new Date()), [jobs, goal]);
  const streak = weekStreak(jobs, goal, new Date());
  const busiestDay = bestApplyWeekday(jobs, new Date());
  const sources = responseRateBySource(jobs);

  const commit = () => {
    const n = Number(draft);
    const g = setGoal(Number.isFinite(n) ? n : goal, user?.id);
    setGoalState(g);
    setEditing(false);
  };

  const copyUpdate = async () => {
    const text = buildWeeklyDigest(jobs, goal, new Date());
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Weekly update copied", { description: "Paste it to a mentor, friend or your notes." });
    } catch {
      toast.error("Couldn't copy here. Try again in a normal browser tab.");
    }
  };

  const nudge = progress.done
    ? `Weekly goal smashed — ${progress.applied} applications. Everything from here is a bonus.`
    : progress.pct >= 60
      ? `Strong week. ${progress.remaining} more and you hit your target.`
      : progress.remaining === 1
        ? "Just one more application this week keeps your streak alive."
        : `${progress.remaining} applications to go this week. Small steps count too.`;

  return (
    <section className="rounded-lg border bg-card p-4" aria-label="Weekly application goal">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <Target className="h-4 w-4" /> Weekly goal
        </h2>
        {editing ? (
          <div className="flex items-center gap-1.5">
            <Input
              type="number" min={1} max={GOAL_MAX} value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && commit()}
              className="h-8 w-20" aria-label="Weekly goal target"
            />
            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={commit} aria-label="Save goal">
              <Check className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="ghost" className="h-8 gap-1 text-xs" onClick={() => { setDraft(String(goal)); setEditing(true); }}>
            <Pencil className="h-3.5 w-3.5" /> Target: {goal}
          </Button>
        )}
      </div>
      <div className="mt-3 flex items-center gap-4">
        <Ring pct={progress.pct} done={progress.done} />
        <div className="min-w-0">
          <div className="text-2xl font-semibold tabular-nums">
            {progress.applied}<span className="text-base font-normal text-muted-foreground"> / {progress.goal} this week</span>
          </div>
          <p className={cn("mt-1 text-sm text-muted-foreground", progress.done && "text-foreground")}>{nudge}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-3 text-sm">
        <span className="flex items-center gap-1.5 font-medium"><Flame className="h-4 w-4 text-primary" />{streak} week{streak === 1 ? "" : "s"} at target</span>
        {busiestDay !== null && <span className="text-muted-foreground">Most applications: {(["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"])[busiestDay]} · past weeks</span>}
        <span className="text-xs text-muted-foreground">Mon–Sun UTC · streak recalculated at current target</span>
        <Button size="sm" variant="outline" className="ml-auto h-8 gap-1.5 text-xs" onClick={copyUpdate}>
          <Copy className="h-3.5 w-3.5" /> Copy weekly update
        </Button>
      </div>
      {!!sources.length && <details className="mt-3 text-sm"><summary className="cursor-pointer font-medium">Recorded responses by source</summary><ul className="mt-2 space-y-2">{sources.map((source) => <li key={source.source} className="flex flex-wrap justify-between gap-2"><span className="break-words">{source.source}</span><span className="tabular-nums text-muted-foreground">{source.responses}/{source.sent} · {source.rate}%</span></li>)}</ul><p className="mt-2 text-xs text-muted-foreground">Based on recorded application stages, not verified replies. Your busiest day is not evidence of a better chance of success.</p></details>}
    </section>
  );
}
