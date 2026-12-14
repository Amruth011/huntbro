import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bell, CalendarClock, Check, ChevronDown, Clock, Ghost, Mail, Trophy } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { Job } from "@/lib/jobs-shared";
import { buildActionSummary } from "@/lib/action-center";
import { FOLLOW_UP_SNOOZE_EVENT, FOLLOW_UP_SNOOZE_KEY as SNOOZE_KEY, STALE_DAYS, snoozeFollowUp } from "@/lib/follow-up";
import { findStaleApplications, snoozeStale, STALE_SNOOZE_KEY } from "@/lib/stale-triage";
import { StaleTriageDialog } from "@/components/StaleTriageDialog";
import { FollowUpDialog } from "@/components/FollowUpDialog";
import { DebriefDialog } from "@/components/DebriefDialog";
import { ROUTINE_TASKS, EVENT, loadRoutine, routineJump, saveRoutine, toggleTask, markRoutine, type RoutineTask } from "@/lib/daily-routine";

type Panel = "followups" | "interviews" | "offers";

/** Single "what needs me today?" card: follow-ups, interviews, offers and the 3-step routine. */
export function ActionCenter({ jobs, loading = false }: { jobs: Job[]; loading?: boolean }) {
  const { user } = useAuth();
  const [snoozed, setSnoozed] = useState<Record<string, number>>({});
  const [routine, setRoutine] = useState<RoutineTask[]>([]);
  const [open, setOpen] = useState<Panel | null>(null);
  const [staleSnoozed, setStaleSnoozed] = useState<Record<string, number>>({});
  const [triageOpen, setTriageOpen] = useState(false);
  const [writing, setWriting] = useState<{ id: string; company: string; role: string; days: number } | null>(null);
  const [debriefing, setDebriefing] = useState<{ id: string; company: string; role: string } | null>(null);

  useEffect(() => {
    const readSnoozed = () => { try { setSnoozed(JSON.parse(localStorage.getItem(SNOOZE_KEY) || "{}")); } catch { /* ignore */ } };
    readSnoozed();
    window.addEventListener(FOLLOW_UP_SNOOZE_EVENT, readSnoozed);
    try { setStaleSnoozed(JSON.parse(localStorage.getItem(STALE_SNOOZE_KEY) || "{}")); } catch { /* ignore */ }
    const sync = () => setRoutine(loadRoutine());
    sync();
    window.addEventListener(EVENT, sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener(FOLLOW_UP_SNOOZE_EVENT, readSnoozed); };
  }, []);

  const { data: savedDue = [] } = useQuery({
    queryKey: ["action-center-saved", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from("saved_jobs")
        .select("id,title,company")
        .or(`reminder_at.lte.${nowIso},deadline_at.lte.${nowIso}`)
        .eq("status", "Saved")
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
  });

  const s = useMemo(() => buildActionSummary(jobs, new Date(), snoozed), [jobs, snoozed]);
  const stale = useMemo(() => findStaleApplications(jobs, new Date(), staleSnoozed), [jobs, staleSnoozed]);
  const followCount = s.followUps.length + savedDue.length;
  const total = followCount + s.interviews.length + s.offers.length + (stale.length > 0 ? 1 : 0);

  function keepWaiting(ids: string[]) {
    const next = snoozeStale(staleSnoozed, ids);
    setStaleSnoozed(next);
    localStorage.setItem(STALE_SNOOZE_KEY, JSON.stringify(next));
  }

  function snooze(id: string) {
    const next = snoozeFollowUp(snoozed, id);
    setSnoozed(next);
    localStorage.setItem(SNOOZE_KEY, JSON.stringify(next));
    markRoutine("followup");
    toast.success("Follow-up recorded — we'll check again in 7 days");
  }
  const tiles: { key: Panel; label: string; n: number; icon: typeof Bell; tone: string }[] = [
    { key: "followups", label: "Follow-ups", n: followCount, icon: CalendarClock, tone: "text-amber-600 bg-amber-500/10" },
    { key: "interviews", label: "Interviews", n: s.interviews.length, icon: Bell, tone: "text-sky-600 bg-sky-500/10" },
    { key: "offers", label: "Offers to decide", n: s.offers.length, icon: Trophy, tone: "text-emerald-600 bg-emerald-500/10" },
  ];
  const doneCount = routine.length;

  return (
    <section aria-labelledby="action-center-title" className="rounded-xl border bg-card p-3 sm:p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2">
        <h2 id="action-center-title" className="truncate text-sm font-semibold">Today</h2>
        <p className="text-xs text-muted-foreground">
          {loading ? "Checking your applications…" : total === 0 ? "All caught up" : `${total} item${total === 1 ? "" : "s"} need you`}
        </p>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2">
        {tiles.map((t) => {
          const Icon = t.icon;
          const expanded = open === t.key;
          return (
            <button
              key={t.key}
              type="button"
              aria-expanded={expanded}
              aria-controls="action-center-panel"
              disabled={t.n === 0}
              onClick={() => setOpen(expanded ? null : t.key)}
              className={cn(
                "flex min-w-0 items-center gap-2 rounded-lg border bg-background px-2 py-2 text-left transition-colors sm:px-3",
                t.n > 0 ? "hover:border-primary/50 hover:bg-primary/5" : "cursor-default opacity-60",
                expanded && "border-primary/60 bg-primary/5",
              )}
            >
              <span className={cn("hidden h-8 w-8 shrink-0 items-center justify-center rounded-md sm:inline-flex", t.tone)}>
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold leading-tight tabular-nums">{t.n}</span>
                <span className="block truncate text-xs text-muted-foreground">{t.label}</span>
              </span>
              {t.n > 0 && <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")} />}
            </button>
          );
        })}
      </div>

      {!loading && stale.length > 0 && (
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-dashed bg-background px-3 py-2">
          <p className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
            <Ghost className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden />
            <span className="min-w-0">
              <span className="font-medium text-foreground">
                {stale.length} application{stale.length === 1 ? "" : "s"} silent for {STALE_DAYS}+ days.
              </span>{" "}
              Clear them out so your follow-ups stay focused.
            </span>
          </p>
          <Button size="sm" variant="outline" onClick={() => setTriageOpen(true)}>Review</Button>
        </div>
      )}
      {writing && (
        <FollowUpDialog key={writing.id} job={writing} open onOpenChange={(o) => { if (!o) setWriting(null); }} onSent={() => snooze(writing.id)} />
      )}
      {debriefing && (
        <DebriefDialog key={debriefing.id} job={debriefing} open onOpenChange={(o) => { if (!o) setDebriefing(null); }} />
      )}
      <StaleTriageDialog open={triageOpen} onOpenChange={setTriageOpen} jobs={stale} onKeepWaiting={keepWaiting} />

      {open && (
        <div id="action-center-panel" className="mt-2 rounded-lg border bg-background p-2">
          {open === "followups" && (
            <ul className="divide-y">
              {s.followUps.slice(0, 5).map((j) => (
                <li key={j.id} className="grid grid-cols-1 gap-2 py-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <Link to="/jobs/$id" params={{ id: j.id }} className="min-w-0 hover:underline">
                    <span className="block truncate text-sm font-medium">{j.role} · {j.company}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" />No reply for {j.days} days</span>
                  </Link>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => setWriting({ id: j.id, company: j.company, role: j.role, days: j.days })}><Mail className="mr-1 h-3.5 w-3.5" />Write follow-up<kbd aria-hidden="true" title="Press f for the highlighted application in the dashboard list" className="ml-1 hidden rounded border px-1 font-mono text-[10px] sm:inline-flex">f</kbd></Button>
                    <Button size="sm" variant="ghost" onClick={() => snooze(j.id)}>Followed up</Button>
                  </div>
                </li>
              ))}
              {s.followUps.length > 5 && <li className="py-2 text-xs text-muted-foreground">+{s.followUps.length - 5} more waiting</li>}
              {savedDue.length > 0 && (
                <li className="py-2 text-sm">
                  <Link to="/saved" search={{ view: "due" }} className="font-medium text-primary hover:underline">
                    {savedDue.length} saved job{savedDue.length === 1 ? " has a" : "s have"} reminder or deadline due →
                  </Link>
                </li>
              )}
            </ul>
          )}
          {(open === "interviews" || open === "offers") && (
            <ul className="divide-y">
              {(open === "interviews" ? s.interviews : s.offers).slice(0, 6).map((j) => (
                <li key={j.id} className="grid grid-cols-1 gap-2 py-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <Link to="/jobs/$id" params={{ id: j.id }} className="min-w-0 hover:underline">
                    <span className="block truncate text-sm font-medium">{j.role} · {j.company}</span>
                    <span className="text-xs text-muted-foreground">{j.status}</span>
                  </Link>
                  {open === "interviews" ? (
                    <div className="flex gap-2">
                      <Button asChild size="sm" variant="outline"><Link to="/briefing/$id" params={{ id: j.id }}>Briefing<kbd aria-hidden="true" title="Press b for the highlighted application in the dashboard list" className="ml-1 hidden rounded border px-1 font-mono text-[10px] sm:inline-flex">b</kbd></Link></Button>
                      <Button size="sm" variant="ghost" onClick={() => setDebriefing({ id: j.id, company: j.company, role: j.role })}>Debrief<kbd aria-hidden="true" title="Press d for the highlighted application in the dashboard list" className="ml-1 hidden rounded border px-1 font-mono text-[10px] sm:inline-flex">d</kbd></Button>
                    </div>
                  ) : (
                    <Button asChild size="sm" variant="outline"><Link to="/jobs/$id" params={{ id: j.id }} search={{ tool: "offer" }}>Negotiate</Link></Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-label="Daily hunt routine">
        <span className="mr-1 text-xs font-medium text-muted-foreground">Routine {doneCount}/3</span>
        {ROUTINE_TASKS.map((t) => {
          const on = routine.includes(t.key);
          const jump = routineJump(t.key, followCount);
          const label = <span className={cn(on && "line-through")}>{t.label}</span>;
          const go = "rounded-r-full py-1 pl-1 pr-2.5 hover:underline";
          return (
            <span
              key={t.key}
              className={cn(
                "inline-flex items-center rounded-full border text-xs transition-colors",
                on ? "border-primary/50 bg-primary/10 text-foreground" : "hover:bg-muted",
              )}
            >
              <button
                type="button"
                aria-pressed={on}
                aria-label={`${on ? "Done" : "Mark done"}: ${t.label}`}
                onClick={() => saveRoutine(toggleTask(routine, t.key))}
                className="rounded-l-full py-1 pl-2.5 pr-1"
              >
                <Check className={cn("h-3 w-3", on ? "text-primary" : "text-muted-foreground/50")} />
              </button>
              {jump.kind === "link" ? (
                <Link to={jump.to} search={{}} className={go}>{label}</Link>
              ) : (
                <button
                  type="button"
                  className={go}
                  onClick={() => { if (jump.kind === "followups") setOpen("followups"); else toast.info(jump.message); }}
                >
                  {label}
                </button>
              )}
            </span>
          );
        })}
      </div>
    </section>
  );
}
