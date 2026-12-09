import { RouteError, RouteNotFound } from "@/components/RouteError";
import { ErrorState } from "@/components/ErrorState";
import { createFileRoute } from "@tanstack/react-router";
import { CardListSkeleton } from "@/components/Skeletons";
import { useEffect, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { extractJobFromInput } from "@/lib/extract-job.functions";
import { JOB_TYPES, WORK_MODES } from "@/lib/jobs-shared";
import { useSourceOptions } from "@/lib/use-source-options";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Bookmark, ExternalLink, Trash2, Bell, Plus, Pencil, Save, X, Sparkles, CheckCircle2, Calendar, Search } from "lucide-react";
import { toast } from "sonner";
import { undoableDelete } from "@/lib/undo";
import { EmptyState } from "@/components/EmptyState";
import { ResumeDropzone } from "@/components/ResumeDropzone";
import { SAVED_VIEWS, deadlinePassed, filterSaved, postponedReminder, reminderDue, savedViewCounts, toSavedView, type SavedView } from "@/lib/saved-jobs-filter";



export const Route = createFileRoute("/_app/saved")({
  errorComponent: ({ error }) => <RouteError error={error} title="Saved jobs failed to load" />,
  notFoundComponent: () => <RouteNotFound />,
  validateSearch: (search: Record<string, unknown>): { apply?: string; view?: string; q?: string } => {
    const out: { apply?: string; view?: string; q?: string } = {};
    const { apply, view, q } = search;
    if (typeof apply === "string") out.apply = apply;
    if (typeof view === "string" && view) out.view = view;
    if (typeof q === "string" && q) out.q = q.slice(0, 120);
    return out;
  },
  head: () => ({
    meta: [
      { property: "og:title", content: "Saved jobs — Huntbro" },
      { property: "og:description", content: "Save job links and titles to apply to later, with optional reminders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Saved jobs — Huntbro" },
      { name: "description", content: "Save job links and titles to apply to later, with optional reminders." },
    ],
  }),
  component: SavedJobs,
});

type SavedJob = {
  id: string;
  user_id: string;
  title: string;
  company: string | null;
  url: string | null;
  notes: string | null;
  reminder_at: string | null;
  deadline_at: string | null;
  priority: SavedPriority;
  status: SavedStatus;
  created_at: string;
};

type SavedStatus = "Saved" | "Expired" | "Applied";
type SavedPriority = "High" | "Normal" | "Low";

type SavedForm = {
  title: string;
  company: string;
  url: string;
  notes: string;
  reminderAt: string;
  deadlineAt: string;
  priority: SavedPriority;
  status: SavedStatus;
};

const SAVED_STATUSES: SavedStatus[] = ["Saved", "Expired", "Applied"];
const SAVED_PRIORITIES: SavedPriority[] = ["High", "Normal", "Low"];

const emptySavedForm = (): SavedForm => ({ title: "", company: "", url: "", notes: "", reminderAt: "", deadlineAt: "", priority: "Normal", status: "Saved" });

function toLocalInputValue(value: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function statusTone(status: SavedStatus): string {
  if (status === "Applied") return "border-primary/40 bg-primary/10 text-primary";
  if (status === "Expired") return "border-destructive/40 bg-destructive/10 text-destructive";
  return "border-border bg-accent text-accent-foreground";
}

function priorityTone(p: SavedPriority): string {
  if (p === "High") return "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400";
  if (p === "Low") return "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
  return "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400";
}

function deadlineTone(iso: string | null): { label: string; cls: string } | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  const days = Math.ceil(ms / 86_400_000);
  const date = new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  if (days < 0) return { label: `Deadline passed · ${date}`, cls: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400" };
  if (days <= 2) return { label: `Due in ${days}d · ${date}`, cls: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400" };
  if (days <= 7) return { label: `Due in ${days}d · ${date}`, cls: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400" };
  return { label: `Due ${date}`, cls: "border-border bg-accent text-muted-foreground" };
}

function normalizeUrl(u: string): string {
  const t = u.trim();
  if (!t) return "";
  if (/^https?:\/\//i.test(t)) return t;
  return `https://${t}`;
}

function SavedJobs() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState<SavedForm>(() => emptySavedForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<SavedForm>(() => emptySavedForm());
  const [aiInput, setAiInput] = useState("");
  const extract = useServerFn(extractJobFromInput);

  const sourceOptions = useSourceOptions();
  const [applyingItem, setApplyingItem] = useState<SavedJob | null>(null);
  const [applyForm, setApplyForm] = useState({
    resumeId: "__none__",
    source: "__none__",
    appliedDate: new Date().toISOString().slice(0, 10),
    location: "",
    workMode: "__none__",
    jobType: "__none__",
    notes: "",
  });
  const [applyResumeFile, setApplyResumeFile] = useState<File | null>(null);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumeUploaded, setResumeUploaded] = useState(false);


  const { data: resumesList = [] } = useQuery({
    queryKey: ["resumes-min", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resumes")
        .select("id,name,kind")
        .eq("kind", "resume")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Array<{ id: string; name: string; kind: string }>;
    },
    enabled: !!user,
  });

  const setAdd = <K extends keyof SavedForm>(key: K, value: SavedForm[K]) => setForm((prev) => ({ ...prev, [key]: value }));
  const setEdit = <K extends keyof SavedForm>(key: K, value: SavedForm[K]) => setEditForm((prev) => ({ ...prev, [key]: value }));


  const autofill = useMutation({
    mutationFn: async () => {
      const raw = aiInput.trim();
      if (!raw) throw new Error("Paste a job link or description first");
      const looksLikeUrl = /^https?:\/\//i.test(raw) || /^[\w-]+(\.[\w-]+)+\//.test(raw);
      const payload = looksLikeUrl ? { url: normalizeUrl(raw) } : { text: raw };
      return await extract({ data: payload });
    },
    onSuccess: (out) => {
      setForm((prev) => ({
        ...prev,
        title: out.role ?? prev.title,
        company: out.company ?? prev.company,
        url: out.url ?? prev.url,
        notes: [out.location ? `Location: ${out.location}` : "", out.notes ?? ""]
          .filter(Boolean)
          .join("\n") || prev.notes,
      }));
      toast.success("Filled in from AI — review and save");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const { data: items = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["saved_jobs", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("saved_jobs")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as SavedJob[];
    },
    enabled: !!user,
  });

  const addItem = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not signed in");
      const title = form.title.trim();
      const company = form.company.trim();
      const url = form.url.trim();
      const notes = form.notes.trim();
      if (!title && !company && !url && !notes) {
        throw new Error("Add a title, company, link or note to save");
      }
      const normalizedUrl = url ? normalizeUrl(url) : null;
      const fallbackTitle = title
        || company
        || (normalizedUrl ? new URL(normalizedUrl).hostname.replace(/^www\./, "") : "")
        || "Untitled";
      const wantsApplied = form.status === "Applied";
      const { data, error } = await supabase.from("saved_jobs").insert({
        user_id: user.id,
        title: fallbackTitle,
        company: company || null,
        url: normalizedUrl,
        notes: notes || null,
        reminder_at: form.reminderAt ? new Date(form.reminderAt).toISOString() : null,
        deadline_at: form.deadlineAt ? new Date(form.deadlineAt).toISOString() : null,
        priority: form.priority,
        status: wantsApplied ? "Saved" : form.status,
      }).select("*").single();
      if (error) throw error;
      return { row: data as SavedJob, wantsApplied };
    },
    onSuccess: (res) => {
      setForm(emptySavedForm());
      qc.invalidateQueries({ queryKey: ["saved_jobs", user?.id] });
      if (res.wantsApplied) {
        openApplyDialog(res.row);
        toast.success("Saved — now pick a resume to apply");
        return;
      }
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });


  const removeItem = (it: { id: string; title?: string | null; company?: string | null }) =>
    undoableDelete({
      qc,
      queryKeys: [["saved_jobs", user?.id]],
      id: it.id,
      label: "Saved job",
      description: [it.title, it.company].filter(Boolean).join(" · ") || undefined,
      commit: async () => {
        const { error } = await supabase.from("saved_jobs").delete().eq("id", it.id);
        if (error) throw error;
      },
    });

  const updateItem = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: SavedForm }) => {
      const title = values.title.trim();
      const company = values.company.trim();
      const url = values.url.trim();
      const notes = values.notes.trim();
      if (!title && !company && !url && !notes) {
        throw new Error("Add a title, company, link or note to save");
      }
      const normalizedUrl = url ? normalizeUrl(url) : null;
      const fallbackTitle = title
        || company
        || (normalizedUrl ? new URL(normalizedUrl).hostname.replace(/^www\./, "") : "")
        || "Untitled";
      const wantsApplied = values.status === "Applied";
      const payload = {
        title: fallbackTitle,
        company: company || null,
        url: normalizedUrl,
        notes: notes || null,
        reminder_at: values.reminderAt ? new Date(values.reminderAt).toISOString() : null,
        deadline_at: values.deadlineAt ? new Date(values.deadlineAt).toISOString() : null,
        priority: values.priority,
        // "Applied" is only committed after the apply dialog collects resume/source
        status: wantsApplied ? "Saved" : values.status,
      };
      const { error } = await supabase.from("saved_jobs").update(payload).eq("id", id);
      if (error) throw error;
      return { id, wantsApplied, payload };
    },
    onSuccess: (res) => {
      setEditingId(null);
      qc.invalidateQueries({ queryKey: ["saved_jobs", user?.id] });
      if (res.wantsApplied) {
        const current = items.find((i) => i.id === res.id);
        openApplyDialog({
          ...(current ?? ({} as SavedJob)),
          id: res.id,
          title: res.payload.title,
          company: res.payload.company,
          url: res.payload.url,
          notes: res.payload.notes,
          status: "Saved",
        } as SavedJob);
        toast.success("Saved — now pick a resume to apply");
        return;
      }
      toast.success("Updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });


  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: SavedStatus }) => {
      const { error } = await supabase.from("saved_jobs").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["saved_jobs", user?.id] });
      qc.invalidateQueries({ queryKey: ["action-center-saved"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const postpone = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("saved_jobs").update({ reminder_at: postponedReminder(new Date(), 3) }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Reminder moved 3 days ahead");
      qc.invalidateQueries({ queryKey: ["saved_jobs", user?.id] });
      qc.invalidateQueries({ queryKey: ["action-center-saved"] });
    },
    onError: (e: Error) => toast.error("Couldn't move the reminder: " + e.message),
  });

  const openApplyDialog = (item: SavedJob) => {
    setApplyingItem(item);
    setApplyResumeFile(null);
    setResumeUploaded(false);

    setApplyForm({
      resumeId: "__none__",
      source: "__none__",
      appliedDate: new Date().toISOString().slice(0, 10),
      location: "",
      workMode: "__none__",
      jobType: "__none__",
      notes: item.notes ?? "",
    });
  };

  // Deep link: /saved?apply=<id> opens the full "Mark as applied" flow
  const { apply: applyParam, view: viewParam, q: query = "" } = Route.useSearch();
  const view = toSavedView(viewParam);
  const navigate = Route.useNavigate();
  const handledApplyParam = useRef<string | null>(null);
  useEffect(() => {
    if (!applyParam || handledApplyParam.current === applyParam) return;
    const item = items.find((i) => i.id === applyParam);
    if (!item) return;
    handledApplyParam.current = applyParam;
    openApplyDialog(item);
    void navigate({ to: ".", search: (prev) => ({ ...(prev.view ? { view: prev.view } : {}), ...(prev.q ? { q: prev.q } : {}) }), replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyParam, items]);



  const moveToApplied = useMutation({
    mutationFn: async () => {
      if (!user || !applyingItem) throw new Error("Missing data");
      const it = applyingItem;

      // Optional inline resume upload
      let resumeId = applyForm.resumeId !== "__none__" ? applyForm.resumeId : null;
      if (applyResumeFile) {
        setUploadingResume(true);
        try {
          const ext = applyResumeFile.name.split(".").pop() || "bin";
          const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
          const { error: upErr } = await supabase.storage
            .from("resumes")
            .upload(path, applyResumeFile, { contentType: applyResumeFile.type || undefined });
          if (upErr) throw upErr;
          const { data: inserted, error: resErr } = await supabase
            .from("resumes")
            .insert({
              user_id: user.id,
              name: applyResumeFile.name.replace(/\.[^.]+$/, ""),
              kind: "resume",
              source_type: "file",
              file_path: path,
              file_name: applyResumeFile.name,
            })
            .select("id")
            .single();
          if (resErr) throw resErr;
          resumeId = inserted.id;
          setResumeUploaded(true);
          toast.success(`Resume uploaded — ${applyResumeFile.name}`);

        } finally {
          setUploadingResume(false);
        }
      }

      const { error: insertErr } = await supabase.from("jobs").insert({
        user_id: user.id,
        role: it.title || "Untitled",
        company: it.company || "Unknown",
        url: it.url,
        notes: applyForm.notes || it.notes,
        status: "Applied",
        applied_date: applyForm.appliedDate,
        resume_id: resumeId,
        source: applyForm.source !== "__none__" && applyForm.source !== "__other__" ? applyForm.source : null,
        location: applyForm.location || null,
        work_mode: applyForm.workMode !== "__none__" ? applyForm.workMode : null,
        job_type: applyForm.jobType !== "__none__" ? applyForm.jobType : null,
      });
      if (insertErr) throw insertErr;
      const { error: delErr } = await supabase.from("saved_jobs").delete().eq("id", it.id);
      if (delErr) throw delErr;
    },
    onSuccess: () => {
      toast.success("Moved to Applied");
      setApplyingItem(null);
      setApplyResumeFile(null);
      setResumeUploaded(false);

      qc.invalidateQueries({ queryKey: ["saved_jobs", user?.id] });
      qc.invalidateQueries({ queryKey: ["resumes-min", user?.id] });
      qc.invalidateQueries({ queryKey: ["resumes"] });
      qc.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleStatusChange = (item: SavedJob, status: SavedStatus) => {
    if (status === "Applied") {
      openApplyDialog(item);
      return;
    }
    updateStatus.mutate({ id: item.id, status });
  };


  const startEdit = (item: SavedJob) => {
    setEditingId(item.id);
    setEditForm({
      title: item.title,
      company: item.company ?? "",
      url: item.url ?? "",
      notes: item.notes ?? "",
      reminderAt: toLocalInputValue(item.reminder_at),
      deadlineAt: toLocalInputValue(item.deadline_at),
      priority: item.priority ?? "Normal",
      status: item.status ?? "Saved",
    });
  };

  const setFilter = (next: { view?: SavedView; q?: string }) => {
    const v = next.view ?? view;
    const text = next.q ?? query;
    void navigate({ to: ".", search: { ...(v !== "all" ? { view: v } : {}), ...(text ? { q: text } : {}) }, replace: true });
  };
  const nowDate = new Date();
  const counts = savedViewCounts(items, nowDate);
  const visible = filterSaved(items, { query, view }, nowDate);
  const filtering = view !== "all" || !!query.trim();

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <div>
        <h1 className="text-2xl font-semibold flex items-center gap-2">
          <Bookmark className="h-6 w-6 text-primary" /> Saved jobs
        </h1>
        <p className="text-sm text-muted-foreground">
          Stash job links to apply later, or just a title/company so you remember to look it up.
        </p>
      </div>

      {counts.due > 0 && view !== "due" && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm">
          <p className="flex min-w-0 items-center gap-2 font-medium">
            <Bell className="h-4 w-4 shrink-0 text-primary" aria-hidden />
            <span className="min-w-0">{counts.due} saved job{counts.due === 1 ? " has a" : "s have a"} reminder or deadline due</span>
          </p>
          <Button size="sm" onClick={() => void navigate({ to: ".", search: { view: "due" }, replace: true })}>Show due</Button>
        </div>
      )}

      <div id="saved-quick-add" className="rounded-xl border border-border bg-card p-5">
        <h2 className="mb-4 text-lg font-medium">Add a saved job</h2>
        <div className="mb-4 rounded-lg border border-dashed border-primary/40 bg-primary/5 p-3">
          <Label className="flex items-center gap-1.5 text-xs font-medium text-primary">
            <Sparkles className="h-3.5 w-3.5" /> Auto-fill with AI
          </Label>
          <p className="mt-1 text-xs text-muted-foreground">
            Paste a job link or the full job description — AI fills role, company and notes for you.
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Textarea
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              placeholder="https://company.com/careers/123  —  or paste job description text"
              className="min-h-[44px] sm:min-h-0 sm:h-10 flex-1"
            />
            <Button
              type="button"
              onClick={() => autofill.mutate()}
              disabled={autofill.isPending || !aiInput.trim()}
              className="shrink-0"
            >
              <Sparkles className="h-4 w-4" /> {autofill.isPending ? "Reading…" : "Auto-fill"}
            </Button>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <Label>Job title / name</Label>
            <Input value={form.title} onChange={(e) => setAdd("title", e.target.value)} placeholder="Senior Frontend Engineer" />
          </div>
          <div>
            <Label>Company</Label>
            <Input value={form.company} onChange={(e) => setAdd("company", e.target.value)} placeholder="Acme Inc." />
          </div>
          <div className="md:col-span-2">
            <Label>Job URL (optional)</Label>
            <Input value={form.url} onChange={(e) => setAdd("url", e.target.value)} placeholder="https://company.com/careers/123" />
          </div>
          <div className="md:col-span-2">
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={(e) => setAdd("notes", e.target.value)} placeholder="Why you want this role…" />
          </div>
          <div>
            <Label>Remind me on</Label>
            <Input type="datetime-local" value={form.reminderAt} onChange={(e) => setAdd("reminderAt", e.target.value)} />
          </div>
          <div>
            <Label>Deadline</Label>
            <Input type="datetime-local" value={form.deadlineAt} onChange={(e) => setAdd("deadlineAt", e.target.value)} />
          </div>
          <div>
            <Label>Priority</Label>
            <Select value={form.priority} onValueChange={(value) => setAdd("priority", value as SavedPriority)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {SAVED_PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(value) => setAdd("status", value as SavedStatus)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {SAVED_STATUSES.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="mt-4">
          <Button onClick={() => addItem.mutate()} disabled={addItem.isPending}>
            <Plus className="h-4 w-4" /> Save job
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {!isLoading && !isError && items.length > 0 && (
          <div className="space-y-2" role="search" aria-label="Find a saved job">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                type="search"
                aria-label="Search saved jobs"
                className="pl-9"
                value={query}
                onChange={(e) => setFilter({ q: e.target.value })}
                placeholder="Search title, company, link or notes…"
                maxLength={120}
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {SAVED_VIEWS.map((v) => {
                const on = view === v.value;
                return (
                  <button
                    key={v.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setFilter({ view: v.value })}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:bg-muted"}`}
                  >
                    {v.label}
                    <span className="tabular-nums">{counts[v.value]}</span>
                  </button>
                );
              })}
              {filtering && (
                <span className="ml-auto text-xs text-muted-foreground" role="status">
                  Showing {visible.length} of {items.length}
                </span>
              )}
            </div>
          </div>
        )}
        {!isLoading && !isError && items.length > 0 && visible.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm">
            <p className="font-medium">{view === "due" && !query.trim() ? "Nothing is due right now." : "No saved jobs match."}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void navigate({ to: ".", search: {}, replace: true })}>Show all saved jobs</Button>
          </div>
        )}
        {isLoading && <CardListSkeleton count={4} />}
        {!isLoading && isError && (
          <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />
        )}
        {!isLoading && !isError && items.length === 0 && (
          <EmptyState
            icon={Bookmark}
            title="No saved jobs yet"
            description="Park interesting roles here with just a link — add the details later when you actually apply."
            actionLabel="Save a job"
            onAction={() => document.getElementById("saved-quick-add")?.scrollIntoView({ behavior: "smooth", block: "center" })}
          />
        )}
        {visible.map((it) => {
          const isEditing = editingId === it.id;
          return (
            <div key={it.id} className="rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/30">
              {isEditing ? (
                <div className="space-y-3">
                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <Label>Job title / name</Label>
                      <Input value={editForm.title} onChange={(e) => setEdit("title", e.target.value)} />
                    </div>
                    <div>
                      <Label>Company</Label>
                      <Input value={editForm.company} onChange={(e) => setEdit("company", e.target.value)} />
                    </div>
                    <div className="md:col-span-2">
                      <Label>Job URL</Label>
                      <Input value={editForm.url} onChange={(e) => setEdit("url", e.target.value)} />
                    </div>
                    <div>
                      <Label>Remind me on</Label>
                      <Input type="datetime-local" value={editForm.reminderAt} onChange={(e) => setEdit("reminderAt", e.target.value)} />
                    </div>
                    <div>
                      <Label>Deadline</Label>
                      <Input type="datetime-local" value={editForm.deadlineAt} onChange={(e) => setEdit("deadlineAt", e.target.value)} />
                    </div>
                    <div>
                      <Label>Priority</Label>
                      <Select value={editForm.priority} onValueChange={(value) => setEdit("priority", value as SavedPriority)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {SAVED_PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Status</Label>
                      <Select value={editForm.status} onValueChange={(value) => setEdit("status", value as SavedStatus)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {SAVED_STATUSES.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="md:col-span-2">
                      <Label>Notes</Label>
                      <Textarea value={editForm.notes} onChange={(e) => setEdit("notes", e.target.value)} />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => setEditingId(null)}><X className="h-4 w-4" /> Cancel</Button>
                    <Button size="sm" onClick={() => updateItem.mutate({ id: it.id, values: editForm })} disabled={updateItem.isPending}>
                      <Save className="h-4 w-4" /> Save changes
                    </Button>
                  </div>
                </div>
              ) : (
                <div>
                  {/* Header */}
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted text-sm font-semibold text-foreground">
                        {(it.company || it.title || "?").trim().charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-semibold leading-tight">{it.title}</div>
                        <div className="mt-0.5 truncate text-xs text-muted-foreground">
                          {it.company || "No company added yet"}
                        </div>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${priorityTone(it.priority ?? "Normal")}`}>
                      {it.priority ?? "Normal"}
                    </span>
                  </div>

                  {/* Status row */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">Status</span>
                    <Select value={it.status ?? "Saved"} onValueChange={(status) => handleStatusChange(it, status as SavedStatus)}>
                      <SelectTrigger className="h-7 w-[130px] rounded-full text-[11px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {SAVED_STATUSES.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusTone(it.status ?? "Saved")}`}>{it.status ?? "Saved"}</span>
                    {(() => {
                      const d = deadlineTone(it.deadline_at);
                      return d ? <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${d.cls}`}>{d.label}</span> : null;
                    })()}
                  </div>

                  {/* Dates */}
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                    {it.created_at && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Saved {new Date(it.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                      </span>
                    )}
                    {it.reminder_at && (() => {
                      const rMs = new Date(it.reminder_at).getTime() - Date.now();
                      const rCls = rMs <= 0
                        ? "text-red-600 dark:text-red-400"
                        : rMs <= 24 * 3600_000
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-muted-foreground";
                      return (
                        <span className={`inline-flex items-center gap-1 ${rCls}`}>
                          <Bell className="h-3 w-3" />
                          Reminder {new Date(it.reminder_at).toLocaleString()}
                        </span>
                      );
                    })()}
                  </div>

                  {it.notes && <p className="mt-2 line-clamp-3 text-xs text-muted-foreground whitespace-pre-wrap">{it.notes}</p>}

                  {/* Footer actions */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {it.status === "Saved" && (
                        <Button size="sm" className="h-7 px-2 text-[11px]" onClick={() => openApplyDialog(it)}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Apply now
                        </Button>
                      )}
                      {it.url && (
                        <a
                          href={it.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Open job post
                        </a>
                      )}
                      {reminderDue(it, nowDate) && (
                        <Button variant="outline" size="sm" className="h-7 px-2 text-[11px]" disabled={postpone.isPending} onClick={() => postpone.mutate(it.id)}>
                          <Bell className="h-3.5 w-3.5" /> Remind me in 3 days
                        </Button>
                      )}
                      {deadlinePassed(it, nowDate) && (
                        <Button variant="outline" size="sm" className="h-7 px-2 text-[11px]" disabled={updateStatus.isPending} onClick={() => updateStatus.mutate({ id: it.id, status: "Expired" })}>
                          <X className="h-3.5 w-3.5" /> Mark expired
                        </Button>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button variant="outline" size="sm" className="h-7 px-2 text-[11px]" onClick={() => startEdit(it)}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button variant="outline" size="sm" className="h-7 px-2 text-[11px] text-muted-foreground hover:text-destructive" onClick={() => removeItem(it)}>
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </Button>
                    </div>
                  </div>
                </div>

              )}
            </div>
          );
        })}
      </div>

      <Dialog open={!!applyingItem} onOpenChange={(open) => !open && setApplyingItem(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" /> Mark as Applied
            </DialogTitle>
            <DialogDescription>
              {applyingItem ? `${applyingItem.title}${applyingItem.company ? " @ " + applyingItem.company : ""}` : ""}
              <br />Everything below is optional — fill what you know, skip the rest.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div>
              <Label>Resume used</Label>
              <Select value={applyForm.resumeId} onValueChange={(v) => setApplyForm((p) => ({ ...p, resumeId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select a resume" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No resume / decide later</SelectItem>
                  {resumesList.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="mt-2">
                <Label className="text-xs text-muted-foreground">Or upload a new resume</Label>
                <div className="mt-1">
                  <ResumeDropzone
                    file={applyResumeFile}
                    uploaded={resumeUploaded}
                    disabled={uploadingResume}
                    onRemoveUploaded={() => {
                      setApplyResumeFile(null);
                      setResumeUploaded(false);
                      setApplyForm((p) => ({ ...p, resumeId: "__none__" }));
                    }}
                    onFile={(f) => {
                      setApplyResumeFile(f);
                      setResumeUploaded(false);
                      if (f) setApplyForm((p) => ({ ...p, resumeId: "__none__" }));
                    }}
                    hint={
                      applyResumeFile
                        ? "It will be saved to your Resumes and attached to this application."
                        : resumesList.length === 0
                          ? "No resumes saved yet — drop one here or skip."
                          : undefined
                    }
                  />
                </div>
              </div>

            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Source</Label>
                <Select
                  value={applyForm.source === "__other__" || (applyForm.source !== "__none__" && !sourceOptions.isKnown(applyForm.source)) ? "__other__" : applyForm.source}
                  onValueChange={(v) => setApplyForm((p) => ({ ...p, source: v === "__other__" ? "__other__" : v }))}
                >
                  <SelectTrigger><SelectValue placeholder="Where did you apply?" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Not specified</SelectItem>
                    {sourceOptions.frequent.length > 0 && (
                      <SelectGroup>
                        <SelectLabel>Most used</SelectLabel>
                        {sourceOptions.frequent.map((s) => (
                          <SelectItem key={`freq-${s.value}`} value={s.value}>{s.value}</SelectItem>
                        ))}
                      </SelectGroup>
                    )}
                    <SelectGroup>
                      {sourceOptions.frequent.length > 0 && <SelectLabel>All sources</SelectLabel>}
                      {sourceOptions.rest.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      <SelectItem value="__other__">Other (type your own)</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {(applyForm.source === "__other__" || (applyForm.source !== "__none__" && !sourceOptions.isKnown(applyForm.source))) && (
                  <Input
                    className="mt-1.5"
                    placeholder="Instagram, WhatsApp group, referral…"
                    maxLength={120}
                    value={applyForm.source === "__other__" ? "" : applyForm.source}
                    onChange={(e) => setApplyForm((p) => ({ ...p, source: e.target.value || "__other__" }))}
                  />
                )}
              </div>
              <div>
                <Label>Applied date</Label>
                <Input type="date" value={applyForm.appliedDate} onChange={(e) => setApplyForm((p) => ({ ...p, appliedDate: e.target.value }))} />
              </div>
              <div>
                <Label>Location</Label>
                <Input placeholder="e.g. Bengaluru" value={applyForm.location} onChange={(e) => setApplyForm((p) => ({ ...p, location: e.target.value }))} />
              </div>
              <div>
                <Label>Work mode</Label>
                <Select value={applyForm.workMode} onValueChange={(v) => setApplyForm((p) => ({ ...p, workMode: v }))}>
                  <SelectTrigger><SelectValue placeholder="Not specified" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Not specified</SelectItem>
                    {WORK_MODES.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Label>Category</Label>
                <Select value={applyForm.jobType} onValueChange={(v) => setApplyForm((p) => ({ ...p, jobType: v }))}>
                  <SelectTrigger><SelectValue placeholder="Not specified" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Not specified</SelectItem>
                    {JOB_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea rows={2} value={applyForm.notes} onChange={(e) => setApplyForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Anything worth remembering…" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApplyingItem(null)}>Cancel</Button>
            <Button onClick={() => moveToApplied.mutate()} disabled={moveToApplied.isPending || uploadingResume}>
              <CheckCircle2 className="h-4 w-4" /> {uploadingResume ? "Uploading…" : moveToApplied.isPending ? "Moving…" : "Move to Applied"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>

  );
}
