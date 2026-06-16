import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { STATUSES, isActive, isInterviewStage, type Job, type Status } from "@/lib/jobs-shared";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PlusCircle, Search, ExternalLink, Trash2, Pencil, Sparkles, FileText, Target, TrendingUp, Lightbulb, ChevronRight, ChevronLeft, CalendarDays, Bell, Clock, Upload, X } from "lucide-react";
import { useState, useMemo, useRef, useEffect } from "react";
import { toast } from "sonner";
import { format, differenceInCalendarDays, startOfDay, startOfWeek, startOfMonth, isAfter, isSameDay, parseISO } from "date-fns";
import { Calendar } from "@/components/ui/calendar";

type ResumeRow = { id: string; name: string; kind: string; file_path: string | null; file_name: string | null };

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Huntbro" }, { name: "description", content: "Track all your job applications." }] }),
  component: Dashboard,
});

const TIPS = [
  { title: "Tailor every resume", body: "Match keywords from the job description. Most companies use ATS filters before a human sees your resume." },
  { title: "Follow up in 5–7 days", body: "If you haven't heard back, send a short, polite email reiterating your interest and fit." },
  { title: "Track your applications", body: "Use notes to record what you sent, when, and any recruiter names. Memory fades fast." },
  { title: "Prep stories, not answers", body: "Have 3–4 STAR-format stories ready. Adapt them to questions rather than memorizing scripts." },
  { title: "Leverage referrals", body: "A warm intro increases response rates dramatically. Ask your network before clicking apply." },
  { title: "Apply before Tuesday noon", body: "Applications submitted early in the week get reviewed faster than Friday afternoon dumps." },
  { title: "Research the interviewer", body: "Spend 5 minutes on LinkedIn before the call. Mention a shared interest to build rapport instantly." },
  { title: "Send a thank-you note", body: "Email within 24 hours of an interview. It keeps you top of mind and shows professionalism." },
];

const FOLLOWUP_DAYS = 5;
const STALE_DAYS = 10;

function Dashboard() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [view, setView] = useState<"table" | "board" | "reminders">("table");
  const [tipIndex, setTipIndex] = useState(0);
  const [dragId, setDragId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);

  // Auto-scroll the window while dragging a kanban card near the viewport edges
  useEffect(() => {
    if (!dragId) return;
    let raf = 0;
    let dy = 0;
    const EDGE = 100; // px from edge that triggers scroll
    const MAX_SPEED = 24; // px per frame
    const onDragOver = (e: DragEvent) => {
      const h = window.innerHeight;
      const y = e.clientY;
      if (y < EDGE) dy = -Math.ceil(((EDGE - y) / EDGE) * MAX_SPEED);
      else if (y > h - EDGE) dy = Math.ceil(((y - (h - EDGE)) / EDGE) * MAX_SPEED);
      else dy = 0;
    };
    const tick = () => {
      if (dy !== 0) window.scrollBy(0, dy);
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("dragover", onDragOver);
    raf = requestAnimationFrame(tick);
    const stop = () => setDragId(null);
    window.addEventListener("drop", stop);
    window.addEventListener("dragend", stop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", stop);
      window.removeEventListener("dragend", stop);
    };
  }, [dragId]);

  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ["jobs", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("jobs")
        .select("*")
        .order("applied_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Job[];
    },
    enabled: !!user,
  });

  const { data: resumes = [] } = useQuery({
    queryKey: ["resumes", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resumes")
        .select("id,name,kind,file_path,file_name")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as ResumeRow[];
    },
    enabled: !!user,
  });

  const { resumeById, resumeByName } = useMemo(() => {
    const byId = new Map<string, ResumeRow>();
    const byName = new Map<string, ResumeRow>();
    for (const r of resumes) {
      byId.set(r.id, r);
      const key = `${r.kind}:${r.name}`;
      if (!byName.has(key)) byName.set(key, r);
    }
    return { resumeById: byId, resumeByName: byName };
  }, [resumes]);

  const getDoc = (kind: "resume" | "cover_letter", id: string | null, name: string | null) => {
    if (id) return resumeById.get(id) ?? null;
    if (name) return resumeByName.get(`${kind}:${name}`) ?? null;
    return null;
  };

  const openFile = async (path: string, fileName?: string | null) => {
    const { data, error } = await supabase.storage.from("resumes").createSignedUrl(path, 300, fileName ? { download: false } : undefined);
    if (error || !data) { toast.error("Couldn't open file"); return; }
    window.open(data.signedUrl, "_blank", "noopener");
  };

  const [attachingKey, setAttachingKey] = useState<string | null>(null);

  const attachDoc = async ({ job, kind, file }: { job: Job; kind: "resume" | "cover_letter"; file: File }) => {
    if (!user) return;
    const currentVersion = kind === "resume" ? job.resume_version : job.cover_letter_version;
    const versionName = currentVersion?.trim() || file.name.replace(/\.[^.]+$/, "");
    const key = `${job.id}:${kind}`;
    setAttachingKey(key);
    try {
      const ext = file.name.split(".").pop() || "bin";
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("resumes").upload(path, file, { contentType: file.type || undefined });
      if (upErr) throw upErr;

      const currentId = kind === "resume" ? job.resume_id : job.cover_letter_id;
      const existing = (currentId ? resumeById.get(currentId) : null) ?? resumeByName.get(`${kind}:${versionName}`);
      let docId = existing?.id ?? "";
      if (existing) {
        const { error } = await supabase.from("resumes").update({
          file_path: path, file_name: file.name, source_type: "file",
        }).eq("id", existing.id);
        if (error) throw error;
      } else {
        const { data: inserted, error } = await supabase.from("resumes").insert({
          user_id: user.id, name: versionName, kind, source_type: "file",
          file_path: path, file_name: file.name,
        }).select("id").single();
        if (error) throw error;
        if (!inserted) throw new Error("Upload saved, but the file record was not returned. Please try again.");
        docId = inserted.id;
      }
      const patch = kind === "resume"
        ? { resume_id: docId || null, resume_version: versionName }
        : { cover_letter_id: docId || null, cover_letter_version: versionName };
      const { error } = await supabase.from("jobs").update(patch).eq("id", job.id);
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["resumes"] });
      await qc.invalidateQueries({ queryKey: ["jobs"] });
      await qc.invalidateQueries({ queryKey: ["resumes-full"] });
      toast.success(`${kind === "resume" ? "Resume" : "Cover letter"} attached`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setAttachingKey(null);
    }
  };

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("jobs").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["jobs"] }),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("jobs").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["jobs"] });
      toast.success("Job removed");
    },
  });

  const filtered = useMemo(() => {
    return jobs.filter((j) => {
      if (statusFilter !== "all" && j.status !== statusFilter) return false;
      if (selectedDate && !isSameDay(parseISO(j.applied_date), selectedDate)) return false;
      if (search) {
        const s = search.toLowerCase();
        return j.role.toLowerCase().includes(s) || j.company.toLowerCase().includes(s);
      }
      return true;
    });
  }, [jobs, search, statusFilter, selectedDate]);

  const appsByDay = useMemo(() => {
    const m = new Map<string, number>();
    for (const j of jobs) {
      const key = j.applied_date.slice(0, 10);
      m.set(key, (m.get(key) ?? 0) + 1);
    }
    return m;
  }, [jobs]);

  const daysWithApps = useMemo(
    () => Array.from(appsByDay.keys()).map((d) => parseISO(d)),
    [appsByDay]
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { total: jobs.length };
    for (const s of STATUSES) c[s] = 0;
    for (const j of jobs) c[j.status] = (c[j.status] ?? 0) + 1;
    return c;
  }, [jobs]);

  const cadence = useMemo(() => {
    const now = new Date();
    const dayStart = startOfDay(now);
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const monthStart = startOfMonth(now);
    let day = 0, week = 0, month = 0;
    for (const j of jobs) {
      const d = new Date(j.applied_date);
      if (isAfter(d, dayStart) || +d === +dayStart) day++;
      if (isAfter(d, weekStart) || +d === +weekStart) week++;
      if (isAfter(d, monthStart) || +d === +monthStart) month++;
    }
    return { day, week, month };
  }, [jobs]);

  const followUps = useMemo(() => {
    const today = new Date();
    return jobs
      .map((j) => ({ j, days: differenceInCalendarDays(today, new Date(j.applied_date)) }))
      .filter(({ j, days }) => (j.status === "Applied" || j.status === "Screening") && days >= FOLLOWUP_DAYS)
      .sort((a, b) => b.days - a.days);
  }, [jobs]);

  const heroMsg = useMemo(() => {
    const total = jobs.length;
    const active = jobs.filter((j) => isActive(j.status)).length;
    const offers = counts.Offer ?? 0;
    if (offers > 0) return { title: `${offers} offer${offers === 1 ? "" : "s"} on the table 🎉`, sub: "Negotiate boldly — you earned this seat." };
    const inInterview = jobs.filter((j) => isInterviewStage(j.status)).length;
    if (inInterview > 0) return { title: "Interviews in motion", sub: "Prep one story per role. You're closer than yesterday." };
    if (active >= 5) return { title: "Momentum is building", sub: `${active} live conversations. Keep the funnel full.` };
    if (total > 0) return { title: "Every application is a rep", sub: "Consistency beats intensity. Add today's hunt." };
    return { title: "Your hunt starts here", sub: "Track every shot. Spot what works. Land the role." };
  }, [jobs, counts]);

  const onDropToStatus = (status: Status) => {
    if (!dragId) return;
    const job = jobs.find((j) => j.id === dragId);
    setDragId(null);
    if (!job || job.status === status) return;
    updateStatus.mutate({ id: dragId, status });
  };

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-accent/10 p-6 md:p-8">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -bottom-12 -left-8 h-40 w-40 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-xl">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-border bg-background/60 px-2.5 py-0.5 text-xs font-medium text-muted-foreground backdrop-blur">
              <Sparkles className="h-3 w-3 text-primary" /> Huntbro
            </div>
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{heroMsg.title}</h1>
            <p className="mt-1.5 text-sm text-muted-foreground md:text-base">{heroMsg.sub}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/jobs/new"><Button size="sm"><PlusCircle className="mr-1.5 h-4 w-4" /> Add job</Button></Link>
              <Link to="/analytics"><Button size="sm" variant="outline"><TrendingUp className="mr-1.5 h-4 w-4" /> View analytics</Button></Link>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <HeroStat icon={<Target className="h-4 w-4" />} label="Total" value={counts.total} />
            <HeroStat icon={<Sparkles className="h-4 w-4" />} label="Active" value={jobs.filter((j) => isActive(j.status)).length} />
            <HeroStat icon={<TrendingUp className="h-4 w-4" />} label="Offers" value={counts.Offer ?? 0} />
          </div>
        </div>
      </div>

      {/* Cadence strip with progress vs goals */}
      <div className="grid gap-3 sm:grid-cols-3">
        <CadenceCard label="Today" value={cadence.day} goal={3} hint="Aim for 2–5 quality apps." />
        <CadenceCard label="This week" value={cadence.week} goal={20} hint="20+ keeps the funnel hot." />
        <CadenceCard label="This month" value={cadence.month} goal={80} hint="Track trends, double down." />
      </div>

      {/* Quick add from link */}
      <QuickAddFromLink />


      {/* Calendar widget */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-medium flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" /> Application calendar</div>
            <div className="text-xs text-muted-foreground">Click any day to see what you applied to.</div>
          </div>
          {selectedDate && (
            <Button variant="ghost" size="sm" onClick={() => setSelectedDate(undefined)}>
              <X className="mr-1 h-3.5 w-3.5" /> Clear date filter
            </Button>
          )}
        </div>
        <div className="flex flex-col gap-4 md:flex-row">
          <div className="shrink-0">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={setSelectedDate}
              modifiers={{ hasApps: daysWithApps }}
              modifiersClassNames={{ hasApps: "relative font-semibold text-primary after:content-[''] after:absolute after:bottom-1 after:left-1/2 after:-translate-x-1/2 after:h-1 after:w-1 after:rounded-full after:bg-primary" }}
              className="rounded-md border border-border pointer-events-auto"
            />
          </div>
          <div className="flex-1 min-w-0">
            {selectedDate ? (
              (() => {
                const dayJobs = jobs.filter((j) => isSameDay(parseISO(j.applied_date), selectedDate));
                return (
                  <div>
                    <div className="mb-2 text-sm font-medium">
                      {format(selectedDate, "EEEE, MMM d, yyyy")} — {dayJobs.length} application{dayJobs.length === 1 ? "" : "s"}
                    </div>
                    {dayJobs.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No applications on this day.</div>
                    ) : (
                      <ul className="space-y-1.5">
                        {dayJobs.map((j) => (
                          <li key={j.id} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm">
                            <Link to="/jobs/$id" params={{ id: j.id }} className="min-w-0 flex-1 truncate hover:text-primary">
                              <span className="font-medium">{j.company}</span> · <span className="text-muted-foreground">{j.role}</span>
                            </Link>
                            <StatusBadge status={j.status} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {Array.from(appsByDay.entries())
                  .sort((a, b) => (a[0] < b[0] ? 1 : -1))
                  .slice(0, 6)
                  .map(([day, n]) => (
                    <button
                      key={day}
                      onClick={() => setSelectedDate(parseISO(day))}
                      className="rounded-lg border border-border bg-background p-2 text-left hover:border-primary/50"
                    >
                      <div className="text-xs text-muted-foreground">{format(parseISO(day), "MMM d")}</div>
                      <div className="text-lg font-semibold">{n} app{n === 1 ? "" : "s"}</div>
                    </button>
                  ))}
                {appsByDay.size === 0 && (
                  <div className="col-span-full rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No applications yet — add one to see it on the calendar.</div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stat strip */}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        <StatCard label="Total" value={counts.total} />
        {STATUSES.map((s) => <StatCard key={s} label={s} value={counts[s] ?? 0} status={s} />)}
      </div>

      {/* Tips */}
      <div className="rounded-xl border border-border bg-card/60 p-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Lightbulb className="h-4 w-4 text-primary" />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{TIPS[tipIndex].title}</span>
              <div className="flex items-center gap-1">
                <button onClick={() => setTipIndex((i) => (i - 1 + TIPS.length) % TIPS.length)} className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="text-xs text-muted-foreground">{tipIndex + 1}/{TIPS.length}</span>
                <button onClick={() => setTipIndex((i) => (i + 1) % TIPS.length)} className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{TIPS[tipIndex].body}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search role or company..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Tabs value={view} onValueChange={(v) => setView(v as "table" | "board" | "reminders")}>
        <TabsList>
          <TabsTrigger value="table">Table</TabsTrigger>
          <TabsTrigger value="board">Kanban</TabsTrigger>
          <TabsTrigger value="reminders" className="gap-1.5">
            <Bell className="h-3.5 w-3.5" /> Reminders
            {followUps.length > 0 && (
              <span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">{followUps.length}</span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="table" className="mt-4">
          {isLoading ? <EmptyState text="Loading…" /> : filtered.length === 0 ? (
            <EmptyState text="No applications yet. Add your first one." />
          ) : (
            <>
              {/* Mobile: card list */}
              <div className="space-y-2 md:hidden">
                {filtered.map((j) => (
                  <div key={j.id} className="rounded-xl border border-border bg-card p-3">
                    <div className="flex items-start justify-between gap-2">
                      <Link to="/jobs/$id" params={{ id: j.id }} className="min-w-0 flex-1">
                        <div className="truncate font-medium">{j.company}</div>
                        <div className="truncate text-sm text-muted-foreground">{j.role}</div>
                      </Link>
                      <StatusBadge status={j.status} />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                      <span>{format(new Date(j.applied_date), "MMM d")} · {j.source ?? "—"}</span>
                      <div className="flex gap-1">
                        {j.url && (
                          <Button asChild variant="ghost" size="icon" className="h-7 w-7">
                            <a href={j.url} target="_blank" rel="noreferrer"><ExternalLink className="h-3.5 w-3.5" /></a>
                          </Button>
                        )}
                        <Button asChild variant="ghost" size="icon" className="h-7 w-7">
                          <Link to="/jobs/$id" params={{ id: j.id }}><Pencil className="h-3.5 w-3.5" /></Link>
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { if (confirm("Delete this job?")) del.mutate(j.id); }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop: full table */}
              <div className="hidden overflow-hidden rounded-xl border border-border md:block">
                <table className="w-full">
                  <thead className="bg-card text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Company</th>
                      <th className="px-4 py-3 text-left font-medium">Role</th>
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      <th className="px-4 py-3 text-left font-medium">Applied</th>
                      <th className="hidden px-4 py-3 text-left font-medium lg:table-cell">Source</th>
                      <th className="px-4 py-3 text-left font-medium">Resume</th>
                      <th className="hidden px-4 py-3 text-left font-medium xl:table-cell">Cover letter</th>
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((j) => {
                      const resume = getDoc("resume", j.resume_id, j.resume_version);
                      const cover = getDoc("cover_letter", j.cover_letter_id, j.cover_letter_version);
                      return (
                      <tr key={j.id} className="border-t border-border hover:bg-card/50">
                        <td className="px-4 py-3 font-medium">
                          <div>{j.company}</div>
                          <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs">
                            <Link to="/jobs/$id" params={{ id: j.id }}><Pencil className="mr-1 h-3 w-3" /> Edit application</Link>
                          </Button>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {j.role}
                          {j.location && <span className="ml-2 text-xs">· {j.location}</span>}
                        </td>
                        <td className="px-4 py-3">
                          <Select value={j.status} onValueChange={(v) => updateStatus.mutate({ id: j.id, status: v })}>
                            <SelectTrigger className="h-7 w-auto border-0 bg-transparent p-0 hover:bg-transparent [&>svg]:hidden">
                              <StatusBadge status={j.status} />
                            </SelectTrigger>
                            <SelectContent>
                              {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">{format(new Date(j.applied_date), "MMM d, yyyy")}</td>
                        <td className="hidden px-4 py-3 text-sm text-muted-foreground lg:table-cell">{j.source ?? "—"}</td>
                        <td className="px-4 py-3 text-sm">
                          <DocCell doc={resume} fallbackName={j.resume_version} onOpen={openFile}
                            onAttach={(file) => attachDoc({ job: j, kind: "resume", file })}
                            uploading={attachingKey === `${j.id}:resume`}
                            canAttach />
                        </td>
                        <td className="hidden px-4 py-3 text-sm xl:table-cell">
                          <DocCell doc={cover} fallbackName={j.cover_letter_version} onOpen={openFile}
                            onAttach={(file) => attachDoc({ job: j, kind: "cover_letter", file })}
                            uploading={attachingKey === `${j.id}:cover_letter`}
                            canAttach />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-1">
                            {j.url && (
                              <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                                <a href={j.url} target="_blank" rel="noreferrer"><ExternalLink className="h-3.5 w-3.5" /></a>
                              </Button>
                            )}
                            <Button asChild variant="outline" size="sm" className="h-8 whitespace-nowrap">
                              <Link to="/jobs/$id" params={{ id: j.id }}><Pencil className="mr-1 h-3.5 w-3.5" /> Edit</Link>
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { if (confirm("Delete this job?")) del.mutate(j.id); }}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );})}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="board" className="mt-4">
          <p className="mb-3 text-xs text-muted-foreground">Drag a card between columns to update its status.</p>
          <div className="gap-3 [column-fill:_balance] columns-1 md:columns-2 xl:columns-3">
            {STATUSES.map((status) => (
              <div key={status} className="mb-3 break-inside-avoid">
                <BoardColumn
                  status={status}
                  jobs={filtered.filter((j) => j.status === status)}
                  onDragStart={(id) => setDragId(id)}
                  onDrop={() => onDropToStatus(status)}
                  isDragOver={!!dragId}
                />
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="reminders" className="mt-4">
          {followUps.length === 0 ? (
            <EmptyState text="No follow-ups due. You're on top of it." />
          ) : (
            <div className="space-y-2">
              {followUps.map(({ j, days }) => {
                const stale = days >= STALE_DAYS;
                return (
                  <div key={j.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${stale ? "bg-destructive/15 text-destructive" : "bg-primary/10 text-primary"}`}>
                      <Clock className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-[200px]">
                      <div className="font-medium">{j.company} · <span className="text-muted-foreground font-normal">{j.role}</span></div>
                      <div className="text-xs text-muted-foreground">
                        Applied {format(new Date(j.applied_date), "MMM d")} · {days} days ago · <StatusBadge status={j.status} />
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground italic">
                      {stale ? "Stale — send a nudge or mark Ghosted" : "Time to follow up"}
                    </div>
                    <div className="flex gap-1.5">
                      {j.url && (
                        <Button asChild size="sm" variant="outline"><a href={j.url} target="_blank" rel="noreferrer"><ExternalLink className="mr-1 h-3.5 w-3.5" /> Job</a></Button>
                      )}
                      <Button asChild size="sm" variant="outline"><Link to="/jobs/$id" params={{ id: j.id }}><Pencil className="mr-1 h-3.5 w-3.5" /> Open</Link></Button>
                      <Button size="sm" variant="ghost" onClick={() => updateStatus.mutate({ id: j.id, status: "Ghosted" })}>Ghosted</Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Mobile FAB — always-reachable Add Job */}
      <Link
        to="/jobs/new"
        className="fixed bottom-20 right-4 z-20 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-transform hover:scale-105 active:scale-95 md:hidden"
        aria-label="Add job"
      >
        <PlusCircle className="h-6 w-6" />
      </Link>
    </div>
  );
}

function CadenceCard({ label, value, goal, hint }: { label: string; value: number; goal: number; hint: string }) {
  const pct = Math.min(100, Math.round((value / goal) * 100));
  const hit = value >= goal;
  return (
    <div className="group relative overflow-hidden rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> {label}</span>
        <span className={hit ? "font-medium text-primary" : ""}>{value}/{goal}</span>
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <div className="text-3xl font-semibold tracking-tight">{value}</div>
        <div className="text-xs text-muted-foreground">apps</div>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full transition-all ${hit ? "bg-primary" : "bg-primary/60"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-2 text-xs text-muted-foreground">{hit ? "Goal hit — great pace." : hint}</div>
    </div>
  );
}

function StatCard({ label, value, status }: { label: string; value: number; status?: Status }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold" style={status ? { color: `var(--status-${status.toLowerCase()})` } : undefined}>
        {value}
      </div>
    </div>
  );
}

function BoardColumn({ status, jobs, onDragStart, onDrop, isDragOver }: { status: Status; jobs: Job[]; onDragStart: (id: string) => void; onDrop: () => void; isDragOver: boolean }) {
  const [over, setOver] = useState(false);
  return (
    <div
      className={`rounded-xl border bg-card/40 p-2 transition-colors ${over && isDragOver ? "border-primary bg-primary/5" : "border-border"}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={() => { setOver(false); onDrop(); }}
    >
      <div className="mb-2 flex items-center justify-between">
        <StatusBadge status={status} />
        <span className="text-[10px] text-muted-foreground">{jobs.length}</span>
      </div>
      <div className="space-y-1.5">
        {jobs.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-2 text-center text-[10px] text-muted-foreground">Drop here</div>
        ) : jobs.map((j) => (
          <div
            key={j.id}
            draggable
            onDragStart={() => onDragStart(j.id)}
            className="cursor-grab active:cursor-grabbing rounded-md border border-border bg-background px-2 py-1.5 hover:border-primary/50"
          >
            <Link to="/jobs/$id" params={{ id: j.id }} className="block">
              <div className="text-sm font-medium truncate">{j.company}</div>
              <div className="text-xs text-muted-foreground truncate">{j.role}</div>
              <div className="mt-0.5 text-[10px] text-muted-foreground">{format(new Date(j.applied_date), "MMM d")}</div>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">{text}</div>;
}

function DocCell({ doc, fallbackName, onOpen, onAttach, uploading, canAttach }: {
  doc: ResumeRow | null | undefined;
  fallbackName: string | null;
  onOpen: (path: string, fileName?: string | null) => void;
  onAttach: (file: File) => void;
  uploading: boolean;
  canAttach: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const triggerPick = () => inputRef.current?.click();
  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) onAttach(f);
  };

  if (doc?.file_path) {
    return (
      <div className="flex items-center gap-1">
        <button onClick={() => onOpen(doc.file_path!, doc.file_name)} className="inline-flex items-center gap-1 text-primary hover:underline">
          <FileText className="h-3.5 w-3.5" /> <span className="truncate max-w-[180px]">{doc.file_name ?? doc.name}</span>
        </button>
        {canAttach && (
          <>
            <button onClick={triggerPick} disabled={uploading} title="Replace file" className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50">
              <Upload className="h-3 w-3" />
            </button>
            <input ref={inputRef} type="file" accept=".pdf,.doc,.docx,.txt,.md,.rtf" className="hidden" onChange={onPick} />
          </>
        )}
      </div>
    );
  }
  if (fallbackName) {
    return (
      <div className="flex items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><FileText className="h-3 w-3 opacity-50" /> {fallbackName}</span>
        <button onClick={triggerPick} disabled={uploading} className="inline-flex items-center gap-1 rounded border border-dashed border-primary/50 px-1.5 py-0.5 text-[10px] font-medium text-primary hover:bg-primary/5 disabled:opacity-50">
          <Upload className="h-3 w-3" /> {uploading ? "Uploading…" : "Attach file"}
        </button>
        <input ref={inputRef} type="file" accept=".pdf,.doc,.docx,.txt,.md,.rtf" className="hidden" onChange={onPick} />
      </div>
    );
  }
  if (canAttach) {
    return (
      <>
        <button onClick={triggerPick} disabled={uploading} className="inline-flex items-center gap-1 rounded border border-dashed border-border px-1.5 py-0.5 text-[10px] text-muted-foreground hover:border-primary/50 hover:text-primary disabled:opacity-50">
          <Upload className="h-3 w-3" /> {uploading ? "Uploading…" : "Attach"}
        </button>
        <input ref={inputRef} type="file" accept=".pdf,.doc,.docx,.txt,.md,.rtf" className="hidden" onChange={onPick} />
      </>
    );
  }
  return <span className="text-muted-foreground">—</span>;
}

function HeroStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="min-w-[72px] rounded-xl border border-border bg-background/60 px-3 py-2 backdrop-blur">
      <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">{icon}{label}</div>
      <div className="mt-0.5 text-xl font-semibold">{value}</div>
    </div>
  );
}

function QuickAddFromLink() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const v = url.trim();
    if (!v) return;
    let parsed: URL;
    try {
      parsed = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    } catch {
      toast.error("Paste a full URL (https://…)");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("saved_jobs").insert({
      user_id: user.id,
      title: parsed.hostname.replace(/^www\./, ""),
      url: parsed.toString(),
      status: "Saved",
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setUrl("");
    toast.success("Saved — add details anytime", {
      action: { label: "Open", onClick: () => navigate({ to: "/saved" }) },
    });
  };
  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-2 rounded-xl border border-dashed border-border bg-card/50 p-4 sm:flex-row sm:items-center"
    >
      <div className="flex-1">
        <div className="flex items-center gap-2 text-sm font-medium">
          <ExternalLink className="h-4 w-4 text-primary" /> Quick save a job link
        </div>
        <div className="text-xs text-muted-foreground">
          Paste any job URL — we'll stash it in Saved jobs. Add role, company or notes later.
        </div>
      </div>
      <div className="flex gap-2">
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://linkedin.com/jobs/view/…"
          className="sm:w-80"
          type="url"
        />
        <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
      </div>
    </form>
  );
}

