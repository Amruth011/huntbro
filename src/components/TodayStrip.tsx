import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Bell, CalendarClock, Trophy, Inbox, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type TodayData = {
  followUpsDue: number;
  interviewsActive: number;
  offers: number;
  pendingSuggestions: number;
  nextFollowUp: { id: string; title: string; company: string | null; reminder_at: string | null } | null;
  nextInterview: { id: string; role: string; company: string; status: string } | null;
};

export function TodayStrip() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data } = useQuery({
    queryKey: ["today-strip", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async (): Promise<TodayData> => {
      const nowIso = new Date().toISOString();

      const [saved, jobs, offers, suggestions] = await Promise.all([
        supabase
          .from("saved_jobs")
          .select("id,title,company,reminder_at,deadline_at")
          .or(`reminder_at.lte.${nowIso},deadline_at.lte.${nowIso}`)
          .order("reminder_at", { ascending: true, nullsFirst: false })
          .limit(10),
        supabase
          .from("jobs")
          .select("id,role,company,status,updated_at")
          .in("status", ["Screening", "Interview R1", "Interview R2", "Final Round"])
          .order("updated_at", { ascending: false })
          .limit(10),
        supabase
          .from("jobs")
          .select("id", { count: "exact", head: true })
          .eq("status", "Offer"),
        supabase
          .from("email_suggestions")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending"),
      ]);

      const followUps = saved.data ?? [];
      const interviews = jobs.data ?? [];
      return {
        followUpsDue: followUps.length,
        interviewsActive: interviews.length,
        offers: offers.count ?? 0,
        pendingSuggestions: suggestions.count ?? 0,
        nextFollowUp: followUps[0]
          ? {
              id: followUps[0].id,
              title: followUps[0].title,
              company: followUps[0].company,
              reminder_at: followUps[0].reminder_at,
            }
          : null,
        nextInterview: interviews[0]
          ? {
              id: interviews[0].id,
              role: interviews[0].role,
              company: interviews[0].company,
              status: interviews[0].status,
            }
          : null,
      };
    },
  });

  const d = data ?? {
    followUpsDue: 0,
    interviewsActive: 0,
    offers: 0,
    pendingSuggestions: 0,
    nextFollowUp: null,
    nextInterview: null,
  };

  const totalToDo = d.followUpsDue + d.interviewsActive + d.offers + d.pendingSuggestions;
  const empty = totalToDo === 0;

  const cards = [
    {
      key: "followups",
      label: "Follow-ups due",
      value: d.followUpsDue,
      icon: CalendarClock,
      tone: "text-amber-500 bg-amber-500/10",
      hint: d.nextFollowUp
        ? `Next: ${d.nextFollowUp.title}${d.nextFollowUp.company ? ` · ${d.nextFollowUp.company}` : ""}`
        : "No follow-ups due",
      onClick: () => navigate({ to: "/saved" }),
    },
    {
      key: "interviews",
      label: "Active interviews",
      value: d.interviewsActive,
      icon: Bell,
      tone: "text-sky-500 bg-sky-500/10",
      hint: d.nextInterview
        ? `${d.nextInterview.role} @ ${d.nextInterview.company} · ${d.nextInterview.status}`
        : "No interviews in progress",
      onClick: () => d.nextInterview && navigate({ to: "/jobs/$id", params: { id: d.nextInterview.id } }),
    },
    {
      key: "offers",
      label: "Offers to decide",
      value: d.offers,
      icon: Trophy,
      tone: "text-emerald-500 bg-emerald-500/10",
      hint: d.offers > 0 ? "Review, negotiate, respond" : "No offers yet — keep going",
      onClick: () => {},
    },
    {
      key: "inbox",
      label: "Inbox suggestions",
      value: d.pendingSuggestions,
      icon: Inbox,
      tone: "text-violet-500 bg-violet-500/10",
      hint: d.pendingSuggestions > 0 ? "Review parsed emails" : "Gmail inbox is clear",
      onClick: () => {},
    },
  ];

  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            What to do today
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {empty
              ? "You're all caught up. Add a new job or reach out to a contact."
              : `${totalToDo} item${totalToDo === 1 ? "" : "s"} needing attention right now.`}
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {cards.map((c) => {
          const Icon = c.icon;
          const active = c.value > 0;
          return (
            <button
              key={c.key}
              type="button"
              onClick={c.onClick}
              className={cn(
                "group relative flex flex-col rounded-lg border bg-background p-3 text-left transition-colors",
                active ? "hover:border-primary/50 hover:bg-primary/5" : "opacity-70",
              )}
            >
              <div className="flex items-center justify-between">
                <span className={cn("inline-flex h-8 w-8 items-center justify-center rounded-md", c.tone)}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-2xl font-semibold tabular-nums">{c.value}</span>
              </div>
              <div className="mt-2 text-sm font-medium">{c.label}</div>
              <div className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{c.hint}</div>
              {active && (
                <ArrowRight className="absolute right-2 top-2 h-3 w-3 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
              )}
            </button>
          );
        })}
      </div>

      {empty && (
        <div className="mt-3 flex justify-end">
          <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/jobs/new" })}>
            Add a job <ArrowRight className="ml-1 h-3 w-3" />
          </Button>
        </div>
      )}
    </section>
  );
}
