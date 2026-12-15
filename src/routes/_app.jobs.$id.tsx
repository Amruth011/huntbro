import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { JobDetailSkeleton } from "@/components/Skeletons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { JobForm, type JobFormData } from "@/components/JobForm";
import { toast } from "sonner";
import { celebrateOffer, shouldCelebrate } from "@/lib/celebrate";
import type { Job, JobEvent } from "@/lib/jobs-shared";
import { EVENT_KINDS } from "@/lib/jobs-shared";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Mail, Phone, Users, Trophy, XCircle, StickyNote, Trash2, Plus, ClipboardList, NotebookPen } from "lucide-react";
import { format } from "date-fns";
import { InterviewCalendarMenu } from "@/components/InterviewCalendarMenu";
import { JobWorkflowTools } from "@/components/JobWorkflowTools";
import { CompanyContacts } from "@/components/CompanyContacts";
import { DebriefDialog } from "@/components/DebriefDialog";
import { roundAction } from "@/lib/interview-debrief";
import { markRoutine } from "@/lib/daily-routine";

export const Route = createFileRoute("/_app/jobs/$id")({
  errorComponent: ({ error }) => <RouteError error={error} title="Job failed to load" />,
  notFoundComponent: () => <RouteNotFound />,
  validateSearch: (search: Record<string, unknown>): { tool?: "ats" | "offer" } =>
    search["tool"] === "ats" || search["tool"] === "offer" ? { tool: search["tool"] } : {},
  head: () => ({
    meta: [
      { title: "Job application timeline & details — Huntbro" },
      {
        name: "description",
        content: "Edit a job application's details and log every email, call, interview, and offer on its timeline with timestamps.",
      },
      { property: "og:title", content: "Job application timeline & details — Huntbro" },
      { property: "og:description", content: "The full story of one job application: details, status, and a timestamped timeline of every interaction." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EditJob,
});

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  email: Mail,
  call: Phone,
  interview: Users,
  offer: Trophy,
  rejection: XCircle,
  note: StickyNote,
};

function EditJob() {
  const { id } = Route.useParams();
  const { tool } = Route.useSearch();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const docsQuery = useQuery({
    queryKey: ["job-workflow-resumes", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resumes")
        .select("id,name,kind,file_name,file_path,content_text")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as { id: string; name: string; kind: string; file_name: string | null; file_path: string | null; content_text: string | null }[];
    },
    enabled: !!user,
  });
  const docs = docsQuery.data ?? [];
  const resumes = docs.filter((d) => d.kind === "resume");
  const coverLetters = docs.filter((d) => d.kind === "cover_letter");

  const { data: job, isLoading } = useQuery({
    queryKey: ["job", user?.id, id],
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select("*").eq("id", id).single();
      if (error) throw error;
      return data as Job;
    },
    enabled: !!user,
  });

  const { data: comparisonJobs = [] } = useQuery({
    queryKey: ["jobs", user?.id],
    enabled: !!user && tool === "offer",
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as Job[];
    },
  });

  const { data: events = [] } = useQuery({
    queryKey: ["job_events", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("job_events")
        .select("*")
        .eq("job_id", id)
        .order("occurred_at", { ascending: false });
      if (error) throw error;
      return data as JobEvent[];
    },
    enabled: !!user,
  });

  const addEvent = useMutation({
    mutationFn: async (e: { kind: string; title: string; body: string; occurred_at: string }) => {
      if (!user) throw new Error("Not signed in");
      const { error } = await supabase.from("job_events").insert({
        user_id: user.id,
        job_id: id,
        kind: e.kind,
        title: e.title,
        body: e.body || null,
        occurred_at: new Date(e.occurred_at).toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["job_events", id] });
      toast.success("Event logged");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const delEvent = useMutation({
    mutationFn: async (eid: string) => {
      const { error } = await supabase.from("job_events").delete().eq("id", eid);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["job_events", id] }),
  });

  if (isLoading) return <JobDetailSkeleton />;
  if (!job) return <div className="text-muted-foreground">Not found</div>;

  const initial: JobFormData = {
    role: job.role,
    company: job.company,
    location: job.location ?? "",
    job_type: job.job_type ?? "",
    work_mode: job.work_mode ?? "",
    url: job.url ?? "",
    status: job.status,
    applied_date: job.applied_date,
    resume_id: job.resume_id ?? "",
    resume_version: job.resume_version ?? "",
    cover_letter_id: job.cover_letter_id ?? "",
    cover_letter_version: job.cover_letter_version ?? "",
    notes: job.notes ?? "",
    source: job.source ?? "",
    level: job.level ?? "",
    ctc_currency: job.ctc_currency ?? "INR",
    ctc_period: job.ctc_period ?? "Annual",
    expected_ctc: job.expected_ctc != null ? String(job.expected_ctc) : "",
    expected_ctc_max: job.expected_ctc_max != null ? String(job.expected_ctc_max) : "",
    offered_ctc: job.offered_ctc != null ? String(job.offered_ctc) : "",
    offered_ctc_max: job.offered_ctc_max != null ? String(job.offered_ctc_max) : "",
    jd_text: job.jd_text ?? "",
    jd_file_path: job.jd_file_path ?? "",
    jd_file_name: job.jd_file_name ?? "",

  };

  const save = async (f: JobFormData) => {
    const payload = {
      role: f.role,
      company: f.company,
      location: f.location || null,
      job_type: f.job_type || null,
      work_mode: f.work_mode || null,
      url: f.url || null,
      status: f.status,
      applied_date: f.applied_date,
      resume_id: f.resume_id || null,
      resume_version: f.resume_version || null,
      cover_letter_id: f.cover_letter_id || null,
      cover_letter_version: f.cover_letter_version || null,
      notes: f.notes || null,
      source: f.source || null,
      level: f.level || null,
      ctc_currency: f.ctc_currency || null,
      ctc_period: f.ctc_period || "Annual",
      expected_ctc: f.expected_ctc ? Number(f.expected_ctc) : null,
      expected_ctc_max: f.expected_ctc_max ? Number(f.expected_ctc_max) : null,
      offered_ctc: f.offered_ctc ? Number(f.offered_ctc) : null,
      offered_ctc_max: f.offered_ctc_max ? Number(f.offered_ctc_max) : null,
      jd_text: f.jd_text || null,
      jd_file_path: f.jd_file_path || null,
      jd_file_name: f.jd_file_name || null,

    };
    const { error } = await supabase.from("jobs").update(payload).eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    markRoutine("pipeline");
    if (shouldCelebrate(job.status, f.status)) void celebrateOffer(f.company || job.company, f.status);
    else toast.success("Updated");
    navigate({ to: "/dashboard" });
  };

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <div>
        <h1 className="text-2xl font-semibold">
          {job.company} · {job.role}
        </h1>
        <p className="text-sm text-muted-foreground">
          Edit details and log every interaction for the full story.
        </p>
      </div>

      <JobWorkflowTools job={job} resumes={resumes} jobs={comparisonJobs} resumesPending={docsQuery.isPending} resumesError={docsQuery.isError} retryResumes={() => { void docsQuery.refetch(); }} tool={tool} onToolChange={(next) => { void navigate({ to: "/jobs/$id", params: { id }, search: next ? { tool: next } : {}, replace: true }); }} />

      <CompanyContacts job={job} />

      <div className="rounded-xl border border-border bg-card p-5">
        <JobForm
          initial={initial}
          onSubmit={save}
          submitLabel="Update job"
          resumes={resumes}
          coverLetters={coverLetters}
        />
      </div>

      <Timeline
        jobId={job.id}
        company={job.company}
        role={job.role}
        events={events}
        onAdd={(e) => addEvent.mutate(e)}
        onDelete={(eid) => delEvent.mutate(eid)}
      />
    </div>
  );
}

function Timeline({
  jobId,
  company,
  role,
  events,
  onAdd,
  onDelete,
}: {
  jobId: string;
  company: string;
  role: string;
  events: JobEvent[];
  onAdd: (e: { kind: string; title: string; body: string; occurred_at: string }) => void;
  onDelete: (id: string) => void;
}) {
  const [kind, setKind] = useState<string>("email");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [when, setWhen] = useState(() => new Date().toISOString().slice(0, 16));
  const [now] = useState(() => new Date());
  const [debriefing, setDebriefing] = useState<JobEvent | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd({ kind, title: title.trim(), body, occurred_at: when });
    setTitle("");
    setBody("");
  };

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">Timeline</h2>
      <p className="text-sm text-muted-foreground">
        Log emails, calls, interviews and notes with timestamps.
      </p>

      <form onSubmit={submit} className="mt-4 grid gap-3 md:grid-cols-[140px_180px_1fr_auto]">
        <Select value={kind} onValueChange={setKind}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {EVENT_KINDS.map((k) => (
              <SelectItem key={k} value={k}>
                {k}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="datetime-local"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          required
        />
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What happened?"
          maxLength={200}
          required
        />
        <Button type="submit">
          <Plus className="mr-1 h-4 w-4" />
          Add
        </Button>
        <Textarea
          className="md:col-span-4"
          rows={2}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Details (optional)"
          maxLength={2000}
        />
      </form>

      <ul className="mt-6 space-y-3">
        {events.length === 0 && <li className="text-sm text-muted-foreground">No events yet.</li>}
        {events.map((ev) => {
          const Icon = ICONS[ev.kind] ?? StickyNote;
          return (
            <li key={ev.id} className="flex gap-3 rounded-lg border border-border p-3">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate text-sm font-medium">{ev.title}</div>
                  <button
                    onClick={() => onDelete(ev.id)}
                    className="text-muted-foreground hover:text-destructive"
                    aria-label="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="text-xs text-muted-foreground">
                  {ev.kind} · {format(new Date(ev.occurred_at), "PP p")}
                </div>
                {ev.body && (
                  <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                    {ev.body}
                  </p>
                )}
                {ev.kind === "interview" && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <InterviewCalendarMenu event={{ id: ev.id, title: `${company} · ${role} · ${ev.title}`, start: ev.occurred_at, description: ev.body ?? "" }} />
                    {roundAction(ev.occurred_at, now) === "briefing" ? (
                      <Button size="sm" variant="outline" className="h-11" asChild>
                        <Link to="/briefing/$id" params={{ id: jobId }} aria-label={`Briefing for ${ev.title}`}><ClipboardList />Briefing</Link>
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" className="h-11" aria-label={`Debrief round: ${ev.title}`} onClick={() => setDebriefing(ev)}><NotebookPen />Debrief round</Button>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {debriefing && (
        <DebriefDialog
          key={debriefing.id}
          job={{ id: jobId, company, role }}
          event={debriefing}
          open
          onOpenChange={(open) => { if (!open) setDebriefing(null); }}
        />
      )}
    </section>
  );
}
