import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  LayoutDashboard,
  PlusCircle,
  Bookmark,
  Building2,
  Send,
  MessageSquareText,
  BarChart3,
  FileText,
  Briefcase,
  LogOut,
  Search,
  CheckCircle2,
  CalendarPlus,
  ArrowRight,
  ChevronLeft,
  XCircle,
  Trophy,
  Play,
  ExternalLink,
} from "lucide-react";
import { postponedReminder } from "@/lib/saved-jobs-filter";
import { JobFollowUpDialog } from "@/components/FollowUpDialog";
import { DebriefDialog } from "@/components/DebriefDialog";
import { QuickLogDialog } from "@/components/QuickLogDialog";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { celebrateOffer } from "@/lib/celebrate";
import { STATUSES, type Job } from "@/lib/jobs-shared";
import { useWalkthrough } from "@/components/Walkthrough";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const NAV_ACTIONS = [
  { to: "/community", label: "Hunter Feed", icon: Send, keywords: "community posts stories referral" },
  { to: "/interview-prep", label: "Interview Prep", icon: FileText, keywords: "questions practice cheat sheet star" },
  { to: "/wins-vents", label: "Wins & Vents", icon: MessageSquareText, keywords: "journal mood diary" },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, keywords: "home overview" },
  { to: "/jobs/new", label: "Add job", icon: PlusCircle, keywords: "new create application" },
  { to: "/saved", label: "Saved jobs", icon: Bookmark, keywords: "bookmarks later" },
  { to: "/outreach", label: "Outreach · Contacts", icon: Building2, keywords: "companies contacts targets people" },
  { to: "/cold", label: "Outreach · Sent mail", icon: Send, keywords: "cold email dm log messages" },
  { to: "/templates", label: "Outreach · Templates", icon: MessageSquareText, keywords: "messages snippets" },
  { to: "/analytics", label: "Analytics", icon: BarChart3, keywords: "stats charts funnel" },
  { to: "/resumes", label: "Resumes", icon: FileText, keywords: "cv files" },
] as const;

type JobLite = Pick<Job, "id" | "role" | "company" | "status">;
type SavedLite = { id: string; title: string; company: string | null; url: string | null; status: string };

export function CommandPalette({ open, onOpenChange }: Props) {
  const openWalkthrough = useWalkthrough();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [selectedJob, setSelectedJob] = useState<JobLite | null>(null);
  const [selectedSaved, setSelectedSaved] = useState<SavedLite | null>(null);
  const [workflow, setWorkflow] = useState<{ action: "followup" | "debrief" | "log"; job: JobLite } | null>(null);
  const closeWorkflow = (nextOpen: boolean) => { if (!nextOpen) setWorkflow(null); };
  const workflowDialog = workflow && (
    workflow.action === "followup" ? <JobFollowUpDialog key={workflow.job.id} job={workflow.job} open onOpenChange={closeWorkflow} /> :
    workflow.action === "debrief" ? <DebriefDialog key={workflow.job.id} job={workflow.job} open onOpenChange={closeWorkflow} /> :
    <QuickLogDialog key={workflow.job.id} job={workflow.job} open onOpenChange={closeWorkflow} />
  );

  useEffect(() => {
    if (!open) {
      setQuery("");
      setSelectedJob(null);
      setSelectedSaved(null);
    }
  }, [open]);

  const { data: jobs } = useQuery({
    enabled: open,
    queryKey: ["cmdk-jobs"],
    staleTime: 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("jobs")
        .select("id, role, company, status")
        .order("updated_at", { ascending: false })
        .limit(50);
      return (data ?? []) as JobLite[];
    },
  });

  const { data: saved } = useQuery({
    enabled: open && !selectedJob && !selectedSaved,
    queryKey: ["cmdk-saved", user?.id],
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("saved_jobs")
        .select("id, title, company, url, status")
        .order("updated_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []) as SavedLite[];
    },
  });

  const remindSaved = useMutation({
    mutationFn: async (item: SavedLite) => {
      if (!user || item.status !== "Saved") throw new Error("Only saved jobs can be reminded");
      const { error } = await supabase.from("saved_jobs").update({ reminder_at: postponedReminder(new Date(), 3) }).eq("id", item.id).eq("status", "Saved");
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Reminder set for 3 days from now");
      for (const key of ["saved_jobs", "action-center-saved", "cmdk-saved"]) void qc.invalidateQueries({ queryKey: [key] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't save reminder"),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("jobs").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: ["jobs"] });
      const keys = [["jobs", user?.id], ["cmdk-jobs"]] as const;
      const snapshots = keys.map((k) => [k, qc.getQueryData(k as unknown as readonly unknown[])] as const);
      qc.setQueryData<Job[]>(["jobs", user?.id], (old) =>
        old?.map((j) => (j.id === id ? { ...j, status } : j)) ?? old,
      );
      qc.setQueryData<JobLite[]>(["cmdk-jobs"], (old) =>
        old?.map((j) => (j.id === id ? { ...j, status } : j)) ?? old,
      );
      return { snapshots };
    },
    onError: (e: unknown, _v, ctx) => {
      ctx?.snapshots.forEach(([k, v]) => qc.setQueryData(k as unknown as readonly unknown[], v));
      toast.error(e instanceof Error ? e.message : "Failed to update");
    },
    onSuccess: (_d, v) => {
      const job = qc.getQueryData<JobLite[]>(["cmdk-jobs"])?.find((j) => j.id === v.id);
      if (v.status === "Offer" || v.status === "Joined") void celebrateOffer(job?.company, v.status);
      else toast.success(`Moved to ${v.status}`);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["jobs"] });
      qc.invalidateQueries({ queryKey: ["cmdk-jobs"] });
    },
  });

  const addFollowUp = useMutation({
    mutationFn: async (job: JobLite) => {
      const { error } = await supabase.from("job_events").insert({
        user_id: user!.id,
        job_id: job.id,
        kind: "note",
        title: "Follow-up scheduled",
        body: `Follow up with ${job.company} about ${job.role}`,
        occurred_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Follow-up scheduled in 3 days");
      qc.invalidateQueries({ queryKey: ["job_events"] });
      qc.invalidateQueries({ queryKey: ["today-strip"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const run = (fn: () => void) => {
    onOpenChange(false);
    setTimeout(fn, 10);
  };

  const runAction = (fn: () => void) => {
    // Keep dialog open for chained actions? No — close after acting.
    fn();
    onOpenChange(false);
  };

  // ---------- Action view for a selected job ----------
  if (selectedSaved) {
    const item = selectedSaved;
    return (
      <CommandDialog open={open} onOpenChange={onOpenChange}>
        <div className="flex items-center gap-2 border-b px-3 py-2 text-xs">
          <button type="button" onClick={() => { setSelectedSaved(null); setQuery(""); }} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-muted-foreground hover:bg-muted"><ChevronLeft className="h-3 w-3" />Back</button>
          <div className="min-w-0 flex-1 truncate">{item.title} · {item.company} · {item.status}</div>
        </div>
        <CommandInput placeholder="Action…" value={query} onValueChange={setQuery} />
        <CommandList>
          <CommandEmpty>No matching action.</CommandEmpty>
          <CommandGroup heading="Saved job actions">
            {item.status === "Saved" && <CommandItem value="apply now resume" onSelect={() => run(() => navigate({ to: "/saved", search: { apply: item.id } }))}><CheckCircle2 className="mr-2 h-4 w-4" />Apply now</CommandItem>}
            {item.url && /^https?:\/\//i.test(item.url) && <CommandItem value="open job post link" onSelect={() => runAction(() => { window.open(item.url!, "_blank", "noopener,noreferrer"); })}><ExternalLink className="mr-2 h-4 w-4" />Open job post</CommandItem>}
            <CommandItem value="view in saved jobs" onSelect={() => run(() => navigate({ to: "/saved", search: { q: item.title } }))}><Bookmark className="mr-2 h-4 w-4" />View in Saved jobs</CommandItem>
            {item.status === "Saved" && <CommandItem value="remind in 3 days" disabled={remindSaved.isPending} onSelect={() => runAction(() => remindSaved.mutate(item))}><CalendarPlus className="mr-2 h-4 w-4" />Remind in 3 days</CommandItem>}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    );
  }
  if (selectedJob) {
    const job = selectedJob;
    const jump = (status: string) => runAction(() => statusMutation.mutate({ id: job.id, status }));
    return (
      <>
      <CommandDialog open={open} onOpenChange={onOpenChange}>
        <div className="flex items-center gap-2 border-b px-3 py-2 text-xs">
          <button
            type="button"
            onClick={() => { setSelectedJob(null); setQuery(""); }}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-muted-foreground hover:bg-muted"
          >
            <ChevronLeft className="h-3 w-3" /> Back
          </button>
          <div className="min-w-0 flex-1 truncate">
            <span className="font-medium">{job.role}</span>
            <span className="text-muted-foreground"> · {job.company} · {job.status}</span>
          </div>
        </div>
        <CommandInput
          placeholder="Action…"
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>No matching action.</CommandEmpty>
          <CommandGroup heading="Quick actions">
            <CommandItem value="write follow up email thank you" onSelect={() => runAction(() => setWorkflow({ action: "followup", job }))}>
              <Send className="mr-2 h-4 w-4" /> Write a follow-up
            </CommandItem>
            <CommandItem value="interview briefing preparation sheet" onSelect={() => run(() => navigate({ to: "/briefing/$id", params: { id: job.id } }))}>
              <FileText className="mr-2 h-4 w-4" /> Interview briefing
            </CommandItem>
            <CommandItem value="debrief interview questions takeaways" onSelect={() => runAction(() => setWorkflow({ action: "debrief", job }))}>
              <MessageSquareText className="mr-2 h-4 w-4" /> Debrief interview
            </CommandItem>
            <CommandItem value="log activity email call interview note" onSelect={() => runAction(() => setWorkflow({ action: "log", job }))}>
              <PlusCircle className="mr-2 h-4 w-4" /> Log activity
            </CommandItem>
            <CommandItem value="mark applied" onSelect={() => jump("Applied")}>
              <CheckCircle2 className="mr-2 h-4 w-4" /> Mark as Applied
            </CommandItem>
            <CommandItem value="move interview r1 screening" onSelect={() => jump("Interview R1")}>
              <ArrowRight className="mr-2 h-4 w-4" /> Move to Interview R1
            </CommandItem>
            <CommandItem value="mark offer" onSelect={() => jump("Offer")}>
              <Trophy className="mr-2 h-4 w-4" /> Mark as Offer
            </CommandItem>
            <CommandItem value="mark rejected" onSelect={() => jump("Rejected — Direct")}>
              <XCircle className="mr-2 h-4 w-4" /> Mark as Rejected
            </CommandItem>
            <CommandItem
              value="add follow up reminder"
              onSelect={() => runAction(() => addFollowUp.mutate(job))}
            >
              <CalendarPlus className="mr-2 h-4 w-4" /> Add reminder note (in 3 days)
            </CommandItem>
            <CommandItem
              value="open detail view"
              onSelect={() => run(() => navigate({ to: "/jobs/$id", params: { id: job.id } }))}
            >
              <Briefcase className="mr-2 h-4 w-4" /> Open job detail
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Move to status">
            {STATUSES.map((s) => (
              <CommandItem key={s} value={`move ${s}`} onSelect={() => jump(s)} disabled={s === job.status}>
                <ArrowRight className="mr-2 h-4 w-4" />
                <span>{s}</span>
                {s === job.status && <span className="ml-auto text-[10px] text-muted-foreground">current</span>}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
      {workflowDialog}
      </>
    );
  }

  // ---------- Root view ----------
  return (
    <>
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder="Search jobs, run actions, or navigate…"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        <CommandGroup heading="Navigate">
          {NAV_ACTIONS.map((a) => (
            <CommandItem
              key={a.to}
              value={`${a.label} ${a.keywords}`}
              onSelect={() => run(() => navigate({ to: a.to }))}
            >
              <a.icon className="mr-2 h-4 w-4" />
              <span>{a.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Actions">
          <CommandItem value="watch walkthrough product tour guide video help" onSelect={() => run(openWalkthrough)}>
            <Play className="mr-2 h-4 w-4" /> Watch HuntBro walkthrough
          </CommandItem>
          <CommandItem
            value="add new job application"
            onSelect={() => run(() => navigate({ to: "/jobs/new" }))}
          >
            <PlusCircle className="mr-2 h-4 w-4" />
            <span>Add new job</span>
            <CommandShortcut>N</CommandShortcut>
          </CommandItem>
          <CommandItem
            value="sign out logout"
            onSelect={() => run(async () => {
              await signOut();
              navigate({ to: "/" });
            })}
          >
            <LogOut className="mr-2 h-4 w-4" />
            <span>Sign out</span>
          </CommandItem>
        </CommandGroup>

        {jobs && jobs.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Jobs — select to act on">
              {jobs.map((j) => (
                <CommandItem
                  key={j.id}
                  value={`job ${j.role} ${j.company} ${j.status}`}
                  onSelect={() => { setSelectedJob(j); setQuery(""); }}
                >
                  <Briefcase className="mr-2 h-4 w-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{j.role}</div>
                    <div className="truncate text-[11px] text-muted-foreground">
                      {j.company} · {j.status}
                    </div>
                  </div>
                  <ArrowRight className="ml-2 h-3 w-3 text-muted-foreground" />
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {saved && saved.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Saved">
              {saved.map((s) => (
                <CommandItem
                  key={s.id}
                  value={`saved ${s.title} ${s.company ?? ""}`}
                  onSelect={() => { setSelectedSaved(s); setQuery(""); }}
                >
                  <Bookmark className="mr-2 h-4 w-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{s.title}</div>
                    {s.company && (
                      <div className="truncate text-[11px] text-muted-foreground">
                        {s.company}
                      </div>
                    )}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
      <div className="flex items-center justify-between border-t px-3 py-2 text-[10px] text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Search className="h-3 w-3" />
          <span>Pick a job for follow-up, interview tools, activity or status</span>
        </div>
        <div className="hidden gap-2 sm:flex">
          <kbd className="rounded bg-muted px-1.5 py-0.5">↑↓</kbd>
          <kbd className="rounded bg-muted px-1.5 py-0.5">↵</kbd>
          <kbd className="rounded bg-muted px-1.5 py-0.5">esc</kbd>
        </div>
      </div>
    </CommandDialog>
    {workflowDialog}
    </>
  );
}
