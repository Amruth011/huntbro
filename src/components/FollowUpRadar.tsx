import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Radar, Copy, Clock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Job } from "@/lib/jobs-shared";
import { jobsNeedingFollowUp, followUpMessage } from "@/lib/follow-up";

const KEY = "huntbro-followup-snooze";

export function FollowUpRadar({ jobs }: { jobs: Job[] }) {
  const [snoozed, setSnoozed] = useState<Record<string, number>>({});
  useEffect(() => {
    try { setSnoozed(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { /* ignore */ }
  }, []);

  const due = useMemo(() => jobsNeedingFollowUp(jobs, new Date(), snoozed), [jobs, snoozed]);
  if (due.length === 0) return null;

  function snooze(id: string) {
    const next = { ...snoozed, [id]: Date.now() + 7 * 86_400_000 };
    setSnoozed(next);
    localStorage.setItem(KEY, JSON.stringify(next));
    toast.success("Done — we'll remind you again in 7 days");
  }

  async function copy(j: (typeof due)[number]) {
    await navigator.clipboard.writeText(followUpMessage(j.role, j.company, j.days));
    toast.success("Follow-up message copied — paste it in your email");
  }

  return (
    <section className="rounded-lg border bg-card p-4">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Radar className="h-4 w-4 text-primary" />
        Follow-up radar
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">{due.length}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">No reply in 7+ days. A short, polite follow-up often gets you noticed.</p>
      <ul className="mt-3 divide-y">
        {due.slice(0, 5).map((j) => (
          <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <Link to="/jobs/$id" params={{ id: j.id }} className="min-w-0 hover:underline">
              <div className="truncate text-sm font-medium">{j.role} · {j.company}</div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" />{j.days} days waiting</div>
            </Link>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => copy(j)}><Copy className="mr-1 h-3.5 w-3.5" />Copy follow-up</Button>
              <Button size="sm" variant="ghost" onClick={() => snooze(j.id)}>Followed up</Button>
            </div>
          </li>
        ))}
      </ul>
      {due.length > 5 && <p className="mt-2 text-xs text-muted-foreground">+{due.length - 5} more waiting</p>}
    </section>
  );
}
