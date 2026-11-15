import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { celebrateOffer, shouldCelebrate } from "@/lib/celebrate";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { toast } from "sonner";
import { Sparkles, Loader2, Quote } from "lucide-react";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { JOB_TYPES, SOURCES, STATUSES, type Job } from "@/lib/jobs-shared";
import { extractJobFromInput } from "@/lib/extract-job.functions";
import { OpportunityDashboard, type Opportunity } from "@/components/OpportunityDashboard";
import { KanbanBoard } from "@/components/KanbanBoard";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { TodayStrip } from "@/components/TodayStrip";
import { OnboardingChecklist } from "@/components/OnboardingChecklist";
import { InsightsPanel } from "@/components/InsightsPanel";
import { FollowUpRadar } from "@/components/FollowUpRadar";
import { DailyRoutine } from "@/components/DailyRoutine";
import { markRoutine } from "@/lib/daily-routine";

import { OfferComparator } from "@/components/OfferComparator";
import { undoableDelete } from "@/lib/undo";
import { ExportMenu } from "@/components/ExportMenu";
import { ReferralDM } from "@/components/ReferralDM";
import { WeeklyGoalCard } from "@/components/WeeklyGoalCard";
import { PipelineFunnel } from "@/components/PipelineFunnel";



export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({
    meta: [
      { title: "Job application dashboard — Huntbro" },
      { name: "description", content: "Your Huntbro job application dashboard: every application on a Kanban pipeline, quick-save from any job link, follow-up reminders, and per-job timelines." },
      { property: "og:title", content: "Job application dashboard — Huntbro" },
      { property: "og:description", content: "Track every job application on a Kanban pipeline with reminders and per-job timelines." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardRoute,
  errorComponent: () => (
    <div className="mx-auto max-w-7xl p-6">
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center">
        <p className="font-medium text-destructive">Error loading opportunities</p>
        <p className="mt-1 text-sm text-muted-foreground">Please refresh the page or try again later.</p>
      </div>
    </div>
  ),
});

const opportunitySchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(140, "Title is too long"),
  url: z
    .string()
    .trim()
    .max(2000, "URL is too long")
    .url("Enter a valid URL like https://example.com/job")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  category: z.string().optional(),
  source: z.string().optional(),
  status: z.string().min(1),
});

const QUOTES = [
  { text: "Every application is a step closer to the offer you deserve.", author: "Huntbro" },
  { text: "Rejection is just data. Keep iterating, keep showing up.", author: "Huntbro" },
  { text: "The best time to follow up was yesterday. The next best time is today.", author: "Huntbro" },
  { text: "One right conversation can change your whole trajectory.", author: "Huntbro" },
  { text: "Your next role is already out there. Let's go find it.", author: "Huntbro" },
];

function HeroQuote() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIndex((i) => (i + 1) % QUOTES.length), 8000);
    return () => clearInterval(id);
  }, []);
  return (
    <section className="glass-strong rounded-xl border p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <Quote className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />
        <div>
          <p className="text-base font-medium leading-relaxed sm:text-lg">{QUOTES[index].text}</p>
          <p className="mt-2 text-xs text-muted-foreground">— {QUOTES[index].author}</p>
        </div>
      </div>
      <div className="mt-4 flex gap-1.5">
        {QUOTES.map((_, i) => (
          <span
            key={i}
            className={`h-1.5 rounded-full transition-all duration-300 ${i === index ? "w-6 bg-foreground" : "w-1.5 bg-muted-foreground/30"}`}
          />
        ))}
      </div>
    </section>
  );
}


function jobToOpportunity(j: Job): Opportunity {
  return {
    id: j.id,
    role: j.role,
    company: j.company,
    url: j.url,
    source: j.source,
    status: j.status,
    category: j.job_type,
    location: j.location,
    work_mode: j.work_mode,
    created_at: j.created_at,
    applied_date: j.applied_date,
  };
}

function inferSource(url: string | null | undefined): string {
  if (!url) return "Other";
  try {
    const h = new URL(url).hostname.toLowerCase();
    if (h.includes("linkedin")) return "LinkedIn";
    if (h.includes("naukri")) return "Naukri";
    if (h.includes("indeed")) return "Indeed";
    if (h.includes("wellfound") || h.includes("angel")) return "Wellfound";
    if (h.includes("glassdoor")) return "Glassdoor";
  } catch { /* noop */ }
  return "Other";
}

type Mode = "saved" | "applied";

function DashboardRoute() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const extract = useServerFn(extractJobFromInput);

  const { data: jobs = [], isLoading, error } = useQuery({
    queryKey: ["jobs", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("jobs")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Job[];
    },
  });

  const { data: resumes = [] } = useQuery({
    queryKey: ["resumes-list", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resumes")
        .select("id,name,file_path,link_url")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as { id: string; name: string; file_path: string | null; link_url: string | null }[];
    },
  });

  const resumeMap = useMemo(() => {
    const m = new Map<string, { id: string; name: string; file_path: string | null; link_url: string | null }>();
    for (const r of resumes) m.set(r.id, r);
    return m;
  }, [resumes]);

  const opportunities = useMemo(
    () => jobs.map((j) => {
      const o = jobToOpportunity(j);
      if (j.resume_id) {
        const r = resumeMap.get(j.resume_id);
        o.resume_id = j.resume_id;
        o.resume_name = r?.name ?? "Resume";
      }
      return o;
    }),
    [jobs, resumeMap],
  );

  const openResume = async (resumeId: string) => {
    const r = resumeMap.get(resumeId);
    if (!r) { toast.error("Resume not found"); return; }
    if (r.link_url) { window.open(r.link_url, "_blank"); return; }
    if (r.file_path) {
      const { data, error } = await supabase.storage.from("resumes").createSignedUrl(r.file_path, 60);
      if (error) { toast.error(error.message); return; }
      window.open(data.signedUrl, "_blank");
      return;
    }
    navigate({ to: "/resumes" });
  };


  // Quick-add via link/paste
  const [quickInput, setQuickInput] = useState("");
  const [fetching, setFetching] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("saved");
  const [quick, setQuick] = useState({
    role: "", company: "", url: "", location: "", notes: "",
    source: "Other", status: "Applied", resume_id: "", job_type: "Full-time",
    reminder_at: "",
  });

  const handleFetch = async () => {
    const input = quickInput.trim();
    if (!input) {
      toast.error("Paste a job link or description");
      return;
    }
    const looksLikeUrl = /^https?:\/\//i.test(input);
    setFetching(true);
    try {
      const result = await extract({
        data: looksLikeUrl ? { url: input } : { text: input },
      });
      const url = result.url ?? (looksLikeUrl ? input : "");
      setQuick({
        role: result.role ?? "",
        company: result.company ?? "",
        url,
        location: result.location ?? "",
        notes: result.notes ?? "",
        source: inferSource(url),
        status: "Applied",
        resume_id: "",
        job_type: "Full-time",
        reminder_at: "",
      });
      setMode("saved");
      setQuickOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not fetch details");
    } finally {
      setFetching(false);
    }
  };

  const saveQuick = useMutation({
    mutationFn: async () => {
      if (!quick.role.trim()) throw new Error("Role is required");
      const reminderIso = quick.reminder_at ? new Date(quick.reminder_at).toISOString() : null;
      if (mode === "saved") {
        const title = quick.company.trim()
          ? `${quick.role.trim()} @ ${quick.company.trim()}`
          : quick.role.trim();
        const { error } = await supabase.from("saved_jobs").insert({
          user_id: user!.id,
          title,
          company: quick.company.trim() || null,
          url: quick.url.trim() || null,
          notes: quick.notes.trim() || null,
          status: "Saved",
          priority: "Medium",
          reminder_at: reminderIso,
        });
        if (error) throw error;
      } else {
        const { data: inserted, error } = await supabase.from("jobs").insert({
          user_id: user!.id,
          role: quick.role.trim(),
          company: quick.company.trim() || "—",
          url: quick.url.trim() || null,
          location: quick.location.trim() || null,
          notes: quick.notes.trim() || null,
          source: quick.source,
          status: quick.status,
          job_type: quick.job_type,
          resume_id: quick.resume_id || null,
          applied_date: new Date().toISOString().slice(0, 10),
        }).select("id").single();
        if (error) throw error;
        if (reminderIso && inserted?.id) {
          const { error: evErr } = await supabase.from("job_events").insert({
            user_id: user!.id,
            job_id: inserted.id,
            kind: "reminder",
            title: `Follow up: ${quick.role.trim()}${quick.company.trim() ? " @ " + quick.company.trim() : ""}`,
            body: quick.notes.trim() || null,
            occurred_at: reminderIso,
          });
          if (evErr) throw evErr;
        }
      }
    },
    onSuccess: () => {
      toast.success(mode === "saved" ? "Saved for later" : "Added to applied");
      setQuickOpen(false);
      setQuickInput("");
      qc.invalidateQueries({ queryKey: ["jobs"] });
      qc.invalidateQueries({ queryKey: ["saved_jobs"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed to save"),
  });

  // Manual add dialog (existing)
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ title: "", url: "", category: "Full-time", source: "Other", status: "Applied" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const addMutation = useMutation({
    mutationFn: async (payload: z.infer<typeof opportunitySchema>) => {
      const [role, ...rest] = payload.title.split("@").map((s) => s.trim());
      const company = rest.join(" @ ") || "—";
      const { error } = await supabase.from("jobs").insert({
        user_id: user!.id,
        role: role || payload.title,
        company,
        url: payload.url ?? null,
        source: payload.source ?? null,
        status: payload.status,
        job_type: payload.category ?? null,
        applied_date: new Date().toISOString().slice(0, 10),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Opportunity added");
      setAddOpen(false);
      setForm({ title: "", url: "", category: "Full-time", source: "Other", status: "Applied" });
      setErrors({});
      qc.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed to add"),
  });

  const handleSubmit = () => {
    const result = opportunitySchema.safeParse(form);
    if (!result.success) {
      const map: Record<string, string> = {};
      for (const issue of result.error.issues) {
        map[issue.path[0] as string] = issue.message;
      }
      setErrors(map);
      return;
    }
    setErrors({});
    addMutation.mutate(result.data);
  };

  const removeJob = (id: string) => {
    const job = jobs.find((j) => j.id === id);
    undoableDelete({
      qc,
      queryKeys: [["jobs", user?.id]],
      id,
      label: "Application",
      description: job ? [job.role, job.company].filter(Boolean).join(" @ ") : undefined,
      commit: async () => {
        const { error } = await supabase.from("jobs").delete().eq("id", id);
        if (error) throw error;
      },
    });
  };

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("jobs").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: ["jobs", user?.id] });
      const prev = qc.getQueryData<Job[]>(["jobs", user?.id]);
      qc.setQueryData<Job[]>(["jobs", user?.id], (old) =>
        old?.map((j) => (j.id === id ? { ...j, status } : j)) ?? old,
      );
      return { prev };
    },
    onError: (e: unknown, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["jobs", user?.id], ctx.prev);
      toast.error(e instanceof Error ? e.message : "Failed to update status");
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["jobs"] }),
  });

  const changeStatus = (id: string, status: string) => {
    const job = jobs.find((j) => j.id === id);
    const prevStatus = job?.status;
    statusMutation.mutate({ id, status });
    if (shouldCelebrate(prevStatus, status)) {
      void celebrateOffer(job?.company, status);
      return;
    }
    if (prevStatus && prevStatus !== status) {
      toast.success(`Moved to ${status}`, {
        action: {
          label: "Undo",
          onClick: () => statusMutation.mutate({ id, status: prevStatus }),
        },
      });
    }
  };

  const patchJobMutation = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Pick<Job, "role" | "company" | "status">> }) => {
      const { error } = await supabase.from("jobs").update(patch).eq("id", id);
      if (error) throw error;
    },
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: ["jobs", user?.id] });
      const prev = qc.getQueryData<Job[]>(["jobs", user?.id]);
      qc.setQueryData<Job[]>(["jobs", user?.id], (old) =>
        old?.map((j) => (j.id === id ? { ...j, ...patch } : j)) ?? old,
      );
      return { prev };
    },
    onError: (e: unknown, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["jobs", user?.id], ctx.prev);
      toast.error(e instanceof Error ? e.message : "Failed to update");
    },
    onSuccess: () => toast.success("Updated"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["jobs"] }),
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Job application dashboard</h1>
          <p className="text-sm text-muted-foreground">Track every opportunity in one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <OfferComparator key={user?.id ?? "signed-out"} jobs={jobs} />
          <ReferralDM jobs={jobs} />
          <ExportMenu />
        </div>
      </header>

      <WeeklyGoalCard jobs={jobs} />

      <OnboardingChecklist />
      {/* Hunt Agent needs an online database; hidden in free on-device mode */}
      <TodayStrip />

      <DailyRoutine />
      <MarkFollowup />
      <FollowUpRadar jobs={jobs} />

      <PipelineFunnel jobs={jobs} />
      <InsightsPanel jobs={jobs} limit={2} />




      <section className="rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Sparkles className="h-4 w-4 text-primary" />
          Quick add with AI
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Paste a job link (or full description). We auto-fetch role, company &amp; details — then you choose to save or mark as applied.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Input
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder="https://… or paste job description"
            onKeyDown={(e) => { if (e.key === "Enter") handleFetch(); }}
          />
          <div className="flex gap-2">
            <Button onClick={handleFetch} disabled={fetching} className="shrink-0">
              {fetching ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Fetching…</> : "Fetch & review"}
            </Button>
            <Button variant="outline" onClick={() => setAddOpen(true)} className="shrink-0">
              Add manually
            </Button>
          </div>
        </div>
      </section>

      <Tabs defaultValue="table" className="space-y-3">
        <div className="flex items-center justify-end">
          <span className="text-xs text-muted-foreground">{jobs.length} total</span>
        </div>

        {(() => {
          const switcher = (
            <TabsList>
              <TabsTrigger value="table">Table</TabsTrigger>
              <TabsTrigger value="kanban">Kanban</TabsTrigger>
              <TabsTrigger value="combine">Combine</TabsTrigger>
            </TabsList>
          );
          return (
            <>
              <TabsContent value="table" className="space-y-3">
                <OpportunityDashboard
                  opportunities={opportunities}
                  isLoading={isLoading}
                  error={error}
                  onEdit={(id) => navigate({ to: "/jobs/$id", params: { id } })}
                  onDelete={removeJob}
                  onStatusChange={changeStatus}
                  onOpenResume={openResume}
                  viewSwitcher={switcher}
                />
              </TabsContent>

              <TabsContent value="kanban" className="space-y-3">
                {switcher}
                <p className="text-xs text-muted-foreground">Drag a card across columns, or double-click a card to edit inline.</p>
                <KanbanBoard
                  jobs={jobs}
                  onStatusChange={changeStatus}
                  onEditJob={(id, patch) => patchJobMutation.mutate({ id, patch })}
                />
              </TabsContent>

              <TabsContent value="combine" className="space-y-6">
                <section className="space-y-3">
                  {switcher}
                  <h2 className="text-lg font-semibold">Kanban board</h2>
                  <KanbanBoard
                    jobs={jobs}
                    onStatusChange={changeStatus}
                    onEditJob={(id, patch) => patchJobMutation.mutate({ id, patch })}
                  />
                </section>
                <section className="space-y-3">
                  <h2 className="text-lg font-semibold">All opportunities</h2>
                  <OpportunityDashboard
                    opportunities={opportunities}
                    isLoading={isLoading}
                    error={error}
                    onEdit={(id) => navigate({ to: "/jobs/$id", params: { id } })}
                    onDelete={removeJob}
                    onStatusChange={changeStatus}
                    onOpenResume={openResume}
                  />
                </section>
              </TabsContent>
            </>
          );
        })()}
      </Tabs>




      {/* Quick-add review dialog */}
      <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Review &amp; save</DialogTitle>
            <DialogDescription>Confirm the details we fetched, then save it.</DialogDescription>
          </DialogHeader>

          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={mode === "saved" ? "default" : "outline"}
              onClick={() => setMode("saved")}
            >Save for later</Button>
            <Button
              type="button"
              size="sm"
              variant={mode === "applied" ? "default" : "outline"}
              onClick={() => setMode("applied")}
            >Mark as applied</Button>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Role *</Label>
                <Input value={quick.role} onChange={(e) => setQuick((q) => ({ ...q, role: e.target.value }))} />
              </div>
              <div>
                <Label>Company</Label>
                <Input value={quick.company} onChange={(e) => setQuick((q) => ({ ...q, company: e.target.value }))} />
              </div>
            </div>
            <div>
              <Label>URL</Label>
              <Input value={quick.url} onChange={(e) => setQuick((q) => ({ ...q, url: e.target.value }))} />
            </div>
            {mode === "applied" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Location</Label>
                    <Input value={quick.location} onChange={(e) => setQuick((q) => ({ ...q, location: e.target.value }))} />
                  </div>
                  <div>
                    <Label>Source</Label>
                    <Select value={quick.source} onValueChange={(v) => setQuick((q) => ({ ...q, source: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {SOURCES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Status</Label>
                    <Select value={quick.status} onValueChange={(v) => setQuick((q) => ({ ...q, status: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Type</Label>
                    <Select value={quick.job_type} onValueChange={(v) => setQuick((q) => ({ ...q, job_type: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {JOB_TYPES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label>Resume</Label>
                  <Select
                    value={quick.resume_id || "none"}
                    onValueChange={(v) => setQuick((q) => ({ ...q, resume_id: v === "none" ? "" : v }))}
                  >
                    <SelectTrigger><SelectValue placeholder="Attach a resume (optional)" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {resumes.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            <div>
              <Label>Reminder (optional)</Label>
              <Input
                type="datetime-local"
                value={quick.reminder_at}
                onChange={(e) => setQuick((q) => ({ ...q, reminder_at: e.target.value }))}
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                You'll get a notification at this time to follow up.
              </p>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea
                rows={3}
                value={quick.notes}
                onChange={(e) => setQuick((q) => ({ ...q, notes: e.target.value }))}
              />
            </div>
          </div>


          <DialogFooter>
            <Button variant="ghost" onClick={() => setQuickOpen(false)}>Cancel</Button>
            <Button onClick={() => saveQuick.mutate()} disabled={saveQuick.isPending}>
              {saveQuick.isPending ? "Saving…" : mode === "saved" ? "Save for later" : "Add to applied"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manual add dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New opportunity</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="title">Title <span className="text-destructive">*</span></Label>
              <Input
                id="title"
                value={form.title}
                placeholder="Software Engineer @ Acme"
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                aria-invalid={!!errors.title}
              />
              {errors.title && <p className="mt-1 text-xs text-destructive">{errors.title}</p>}
            </div>
            <div>
              <Label htmlFor="url">URL</Label>
              <Input
                id="url"
                value={form.url}
                placeholder="https://…"
                onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
                aria-invalid={!!errors.url}
              />
              {errors.url && <p className="mt-1 text-xs text-destructive">{errors.url}</p>}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {JOB_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Source</Label>
                <Select value={form.source} onValueChange={(v) => setForm((f) => ({ ...f, source: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SOURCES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={addMutation.isPending}>
              {addMutation.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MarkFollowup() {
  useEffect(() => { markRoutine("followup"); }, []);
  return null;
}
