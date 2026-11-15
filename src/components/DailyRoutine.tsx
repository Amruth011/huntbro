import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROUTINE_TASKS, EVENT, loadRoutine, saveRoutine, toggleTask, type RoutineTask } from "@/lib/daily-routine";

export function DailyRoutine() {
  const [done, setDone] = useState<RoutineTask[]>([]);
  useEffect(() => {
    const sync = () => setDone(loadRoutine());
    sync(); window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  const n = done.length;
  return (
    <section className="rounded-2xl border bg-card p-3 sm:p-4" aria-label="Daily hunt routine">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-semibold">🔥 Daily Hunt Routine</span>
        <span className="text-xs text-muted-foreground">{n === 3 ? "All done today — nice!" : `${n}/3 · resets each morning`}</span>
      </div>
      <ul className="grid gap-2 sm:grid-cols-3">
        {ROUTINE_TASKS.map((t) => {
          const on = done.includes(t.key);
          return (
            <li key={t.key} className={cn("flex items-center gap-2 rounded-lg border px-2 py-2 text-sm", on && "border-primary/50 bg-primary/10")}>
              <button type="button" aria-pressed={on} aria-label={`Mark "${t.label}" ${on ? "not done" : "done"}`}
                onClick={() => saveRoutine(toggleTask(done, t.key))}
                className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border", on && "border-primary bg-primary text-primary-foreground")}>
                {on && <Check className="h-4 w-4" />}
              </button>
              <Link to={t.to as "/dashboard"} className={cn("min-w-0 flex-1 truncate hover:underline", on && "text-muted-foreground line-through")}>{t.label}</Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
