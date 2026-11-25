import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Trash2, Copy, Pencil, FileText, Printer, Share2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PracticeMode } from "@/components/PracticeMode";
import { InterviewCalendarMenu } from "@/components/InterviewCalendarMenu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { QUESTION_CATEGORIES, questionItems, reconcileQuestions, practiceGroups, rateQuestion, type QuestionCategory } from "@/lib/interview-questions";
import { linkedInterview } from "@/lib/job-workflow";
import type { Job } from "@/lib/jobs-shared";

export const Route = createFileRoute("/_app/interview-prep")({
  errorComponent: ({ error }) => <RouteError error={error} title="Interview Prep failed to load" />,
  notFoundComponent: () => <RouteNotFound />,
  validateSearch: (search: Record<string, unknown>): { job?: string } =>
    typeof search["job"] === "string" && search["job"].trim() ? { job: search["job"] } : {},
  head: () => ({
    meta: [
      { title: "Interview Prep — Huntbro" },
      { name: "description", content: "Save interview questions, topics and rounds from every interview, and build STAR stories to practise." },
      { property: "og:title", content: "Interview Prep — Huntbro" },
      { property: "og:description", content: "Turn every interview — cracked or not — into practice for the next one." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: InterviewPrep,
});

// Stored in the existing wins_vents table (kind "interview" / "star", content = JSON) — no new database setup.
const db = supabase as unknown as { from: (t: string) => any };
type Row = { id: string; kind: string; content: string; company: string | null; created_at: string };
type Interview = { role: string; date: string; outcome: string; rounds: string; topics: string; questions: string; tips: string; rehire: string; jobId?: string; mastered?: number[]; questionTags?: QuestionCategory[] };
type Star = { title: string; situation: string; task: string; action: string; result: string };

const SAMPLE_ROWS: Row[] = [
  { id: "sample-1", kind: "interview", company: "Sample · Product company", created_at: "2026-01-01", content: JSON.stringify({ role: "Software Engineer", date: "", outcome: "Starter set", rounds: "Online test → DSA → System design → HR", topics: "Arrays, Hashing, APIs, Behavioural", questions: "Tell me about yourself.\nFind two numbers in an array that add up to a target.\nDesign a URL shortener.\nDescribe a conflict with a teammate and how you resolved it.\nWhy do you want to leave your current role?", tips: "Use STAR for behavioural answers; think aloud in coding rounds.", rehire: "" }) },
  { id: "sample-2", kind: "interview", company: "Sample · Any role", created_at: "2026-01-01", content: JSON.stringify({ role: "Common questions", date: "", outcome: "Starter set", rounds: "Recruiter screen → Manager round", topics: "Motivation, Strengths, Salary", questions: "What is your biggest strength and weakness?\nWhere do you see yourself in 3 years?\nWhat are your salary expectations?\nTell me about a failure and what you learned.", tips: "Research the company; prepare 2 questions to ask them.", rehire: "" }) },
];

const parse = <T,>(s: string): T | null => { try { return JSON.parse(s) as T; } catch { return null; } };
const EMPTY_I: Interview = { role: "", date: "", outcome: "Not selected", rounds: "", topics: "", questions: "", tips: "", rehire: "" };
const EMPTY_S: Star = { title: "", situation: "", task: "", action: "", result: "" };

function InterviewPrep() {
  const { user } = useAuth();
  const { job: sourceJobId } = Route.useSearch();
  const handledJob = useRef<string | null>(null);
  const qc = useQueryClient();
  const [tab, setTab] = useState<"vault" | "star">("vault");
  const [company, setCompany] = useState("");
  const [iv, setIv] = useState<Interview>(EMPTY_I);
  const [st, setSt] = useState<Star>(EMPTY_S);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [cheat, setCheat] = useState(false);
  const [practice, setPractice] = useState(false);
  const ratingPending = useRef(false);

  const startEdit = (r: Row) => {
    if (r.kind === "interview") {
      const d = parse<Interview>(r.content); if (!d) return;
      setIv({ ...EMPTY_I, ...d }); setCompany(r.company ?? ""); setTab("vault");
    } else {
      const d = parse<Star>(r.content); if (!d) return;
      setSt({ ...EMPTY_S, ...d }); setTab("star");
    }
    setEditingId(r.id); setCheat(false); setPractice(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const cancelEdit = () => { setEditingId(null); setIv(sourceJob.data ? { ...EMPTY_I, jobId: sourceJob.data.id, role: sourceJob.data.role, outcome: "Waiting" } : EMPTY_I); setSt(EMPTY_S); setCompany(sourceJob.data?.company ?? ""); };

  const setMastered = async (r: { id: string; content: string }, idx: number, mastered: boolean) => {
    if (!user || ratingPending.current) return false;
    const latest = qc.getQueryData<Row[]>(["interview-prep", user.id])?.find((row) => row.id === r.id);
    if (!latest) return false;
    const d = parse<Interview>(latest.content); if (!d) return false;
    const next = rateQuestion(d, idx, mastered);
    if (next === d) return false;
    const content = JSON.stringify(next);
    ratingPending.current = true;
    try {
      const { data, error } = await db.from("wins_vents").update({ content }).eq("id", r.id).eq("user_id", user.id).select("id").single();
      if (error || !data) throw new Error(error?.message ?? "Interview no longer available");
      qc.setQueryData<Row[]>(["interview-prep", user.id], (old) => old?.map((x) => x.id === r.id ? { ...x, content } : x));
      if (editingId === r.id) setIv((old) => ({ ...old, mastered: next.mastered ?? [] }));
      return true;
    } catch {
      toast.error("Couldn't save the rating. Try again.");
      return false;
    } finally { ratingPending.current = false; }
  };
  const toggleMastered = (r: Row, idx: number) => {
    const d = parse<Interview>(r.content);
    if (d) void setMastered(r, idx, !(d.mastered ?? []).includes(idx));
  };

  const rows = useQuery({
    queryKey: ["interview-prep", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await db.from("wins_vents").select("*").in("kind", ["interview", "star"]).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  const sourceJob = useQuery({
    queryKey: ["job", user?.id, sourceJobId],
    enabled: !!user && !!sourceJobId,
    queryFn: async () => {
      if (!sourceJobId) throw new Error("No application selected");
      const { data, error } = await supabase.from("jobs").select("*").eq("id", sourceJobId).single();
      if (error) throw error;
      return data as Job;
    },
  });
  useEffect(() => {
    if (!sourceJobId) { handledJob.current = null; return; }
    const job = sourceJob.data;
    if (!job || !rows.isSuccess || handledJob.current === job.id) return;
    const existing = linkedInterview(job, rows.data.filter((row) => row.kind === "interview"));
    const saved = existing ? parse<Interview>(existing.content) : null;
    setCompany(existing?.company ?? job.company);
    setIv(saved ? { ...EMPTY_I, ...saved, jobId: job.id } : { ...EMPTY_I, role: job.role, jobId: job.id, outcome: "Waiting" });
    setEditingId(existing?.id ?? null);
    setTab("vault"); setCheat(false); setPractice(false);
    handledJob.current = job.id;
  }, [sourceJobId, sourceJob.data, rows.data, rows.isSuccess]);

  const save = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sign in to save");
      const payload = tab === "vault"
        ? { kind: "interview", content: JSON.stringify(iv), company: company.trim() || null }
        : { kind: "star", content: JSON.stringify(st), company: null };
      const { error } = editingId
        ? await db.from("wins_vents").update(payload).eq("id", editingId)
        : await db.from("wins_vents").insert({ user_id: user.id, ...payload });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(editingId ? "Updated" : tab === "vault" ? "Interview saved — future you will thank you" : "STAR story saved");
      setIv(EMPTY_I); setSt(EMPTY_S); setCompany(""); setEditingId(null);
      qc.invalidateQueries({ queryKey: ["interview-prep"] });
    },
    onError: (e: Error) => toast.error("Couldn't save: " + e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("wins_vents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["interview-prep"] }),
  });

  const q = search.trim().toLowerCase();
  const list = (rows.data ?? []).filter((r) => (tab === "vault" ? r.kind === "interview" : r.kind === "star"))
    .filter((r) => !q || (r.company ?? "").toLowerCase().includes(q) || r.content.toLowerCase().includes(q));

  const contextPending = !!sourceJobId && (sourceJob.isPending || rows.isPending);
  const contextFailed = !!sourceJobId && (sourceJob.isError || rows.isError);
  const canSave = !contextPending && !contextFailed && (tab === "vault" ? !!company.trim() && !!(iv.questions.trim() || iv.topics.trim()) : !!st.title.trim() && !!st.action.trim());

  const field = (label: string, el: React.ReactNode) => (
    <label className="block space-y-1 text-sm"><span className="font-medium">{label}</span>{el}</label>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">
      <header className="interview-no-print rounded-2xl border bg-card p-6">
        <h1 className="text-2xl font-semibold">Interview Prep</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Didn't crack it? That interview still taught you something. Save the rounds, topics and exact questions asked,
          so you walk in ready when the same company hires again — or any company asks the same thing. Build STAR stories for behavioural rounds too.
        </p>
      </header>

      {sourceJobId && <div className="interview-no-print space-y-2 border-l-2 border-primary pl-4">
        {contextPending ? <p role="status" className="text-sm text-muted-foreground">Loading application and saved interview notes…</p> : contextFailed ? <div role="alert" className="space-y-2"><p className="text-sm">Couldn't load this application or its interview notes.</p><Button size="sm" variant="outline" onClick={() => { void sourceJob.refetch(); void rows.refetch(); }}>Try again</Button></div> : <p className="break-words text-sm font-medium">{sourceJob.data?.company} · {sourceJob.data?.role}{editingId ? " · Saved interview" : " · New interview"}</p>}
        <Button asChild variant="link" size="sm" className="h-auto px-0"><Link to="/jobs/$id" params={{ id: sourceJobId }}>Back to application</Link></Button>
      </div>}

      <div className="interview-no-print flex gap-2">
        {([["vault", "📒 Interview Vault"], ["star", "⭐ STAR Stories"]] as const).map(([k, l]) => (
          <Button key={k} variant={tab === k ? "default" : "outline"} size="sm" onClick={() => setTab(k)}>{l}</Button>
        ))}
      </div>

      <section className="interview-no-print space-y-3 rounded-2xl border bg-card p-6">
        <fieldset disabled={contextPending || contextFailed} className="space-y-3">
        {tab === "vault" ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {field("Company *", <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Google" />)}
              {field("Role", <Input value={iv.role} onChange={(e) => setIv({ ...iv, role: e.target.value })} placeholder="e.g. Frontend Engineer" />)}
              {field("Interview date", <Input type="date" value={iv.date} onChange={(e) => setIv({ ...iv, date: e.target.value })} />)}
              {field("Outcome", (
                <select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={iv.outcome} onChange={(e) => setIv({ ...iv, outcome: e.target.value })}>
                  {["Not selected", "Selected", "Waiting", "I withdrew"].map((o) => <option key={o}>{o}</option>)}
                </select>
              ))}
              {field("Can re-apply / they hire again", <Input type="date" value={iv.rehire} onChange={(e) => setIv({ ...iv, rehire: e.target.value })} />)}
            </div>
            {field("Interview process / rounds", <Textarea rows={2} value={iv.rounds} onChange={(e) => setIv({ ...iv, rounds: e.target.value })} placeholder="e.g. Online test → 2 technical → manager → HR" />)}
            {field("Topics covered", <Input value={iv.topics} onChange={(e) => setIv({ ...iv, topics: e.target.value })} placeholder="e.g. React, SQL joins, system design (comma separated)" />)}
            {field("Questions they asked (one per line)", <Textarea rows={5} value={iv.questions} onChange={(e) => setIv(reconcileQuestions(iv, e.target.value))} placeholder={"Explain the virtual DOM\nDesign a URL shortener\nTell me about a conflict with a teammate"} />)}
            {questionItems(iv).length > 0 && (
              <div className="space-y-2">
                <h2 className="text-sm font-medium">Question categories</h2>
                {questionItems(iv).map((item) => (
                  <div key={item.index} className="grid min-w-0 items-center gap-2 border-b pb-2 sm:grid-cols-[minmax(0,1fr)_220px]">
                    <p className="break-words text-sm">{item.index + 1}. {item.text}</p>
                    <QuestionCategorySelect category={item.category} label={`Category for question ${item.index + 1}`} onChange={(category) => {
                      const tags = questionItems(iv).map((q) => q.category);
                      tags[item.index] = category;
                      setIv({ ...iv, questionTags: tags });
                    }} />
                  </div>
                ))}
              </div>
            )}
            {field("What I'd do differently next time", <Textarea rows={2} value={iv.tips} onChange={(e) => setIv({ ...iv, tips: e.target.value })} />)}
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">STAR = Situation, Task, Action, Result. Prepare 5–6 stories and reuse them for most behavioural questions.</p>
            {field("Story title *", <Input value={st.title} onChange={(e) => setSt({ ...st, title: e.target.value })} placeholder="e.g. Fixed a production outage under pressure" />)}
            {field("Situation — the context", <Textarea rows={2} value={st.situation} onChange={(e) => setSt({ ...st, situation: e.target.value })} />)}
            {field("Task — your responsibility", <Textarea rows={2} value={st.task} onChange={(e) => setSt({ ...st, task: e.target.value })} />)}
            {field("Action — what YOU did *", <Textarea rows={3} value={st.action} onChange={(e) => setSt({ ...st, action: e.target.value })} />)}
            {field("Result — the outcome, with numbers if possible", <Textarea rows={2} value={st.result} onChange={(e) => setSt({ ...st, result: e.target.value })} />)}
          </>
        )}
        <div className="flex gap-2">
          <Button disabled={!canSave || save.isPending} onClick={() => save.mutate()}>{editingId ? "Update" : "Save"}</Button>
          {editingId && <Button variant="outline" onClick={cancelEdit}>Cancel edit</Button>}
        </div>
        </fieldset>
      </section>

      <div className="interview-no-print flex flex-wrap gap-2">
        <Input className="min-w-0 flex-1 basis-48" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tab === "vault" ? "Search by company, topic or question…" : "Search stories…"} />
        {tab === "vault" && (
          <Button variant={cheat ? "default" : "outline"} onClick={() => { setCheat(!cheat); setPractice(false); }}><FileText className="mr-1 h-4 w-4" />Cheat sheet</Button>
        )}
        {tab === "vault" && (
          <Button variant={practice ? "default" : "outline"} onClick={() => { setPractice(!practice); setCheat(false); }}>🎯 Practice mode</Button>
        )}
      </div>

      {practice && tab === "vault" ? (
        rows.isPending ? <p role="status">Loading your questions…</p> : rows.isError ? <div role="alert" className="space-y-2"><p>Couldn't load your questions.</p><Button variant="outline" onClick={() => void rows.refetch()}>Try again</Button></div> : <PracticeMode rows={list.length || q || rows.data?.some((r) => r.kind === "interview") ? list : SAMPLE_ROWS} sample={!q && !rows.data?.some((r) => r.kind === "interview")} onRate={setMastered} />
      ) : cheat && tab === "vault" ? (
        <CheatSheet list={list.length ? list : SAMPLE_ROWS} />
      ) : (
        <div className="space-y-3">
          {list.length === 0 && <p className="text-sm text-muted-foreground">Nothing saved yet.{tab === "vault" && " Try Practice mode or Cheat sheet with starter questions."}</p>}
          {list.map((r) => tab === "vault"
            ? <InterviewCard key={r.id} r={r} onDelete={() => { if (confirm("Delete this interview?")) remove.mutate(r.id); }} onEdit={() => startEdit(r)} onToggle={(i) => toggleMastered(r, i)} />
            : <StarCard key={r.id} r={r} onDelete={() => { if (confirm("Delete this story?")) remove.mutate(r.id); }} onEdit={() => startEdit(r)} />)}
        </div>
      )}
    </div>
  );
}

function CheatSheet({ list }: { list: Row[] }) {
  return (
    <section className="interview-cheat-sheet space-y-4 rounded-lg border bg-card p-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Interview cheat sheet</h2>
        <Button className="interview-no-print" size="sm" variant="outline" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Print / Save as PDF</Button>
      </div>
      {list.map((r) => {
        const d = parse<Interview>(r.content); if (!d) return null;
        const qs = questionItems(d);
        const groups = practiceGroups(d);
        const todo = qs.filter((q) => !q.mastered);
        return (
          <div key={r.id} className="interview-cheat-entry break-words border-t pt-3 first:border-t-0 first:pt-0">
            <h3 className="font-semibold">{r.company}{d.role && ` · ${d.role}`}</h3>
            {d.date && <p className="text-muted-foreground">{d.date} · {d.outcome}</p>}
            {d.rounds && <p><b>Rounds:</b> {d.rounds}</p>}
            {d.topics && <p><b>Topics:</b> {d.topics}</p>}
            {todo.length > 0 && <><p className="mt-2 font-medium">Still to practise ({todo.length}/{qs.length}):</p>{groups.map((group) => (
              <div key={group.value} className="interview-question-group mt-2">
                <h4 className="font-medium">{group.label}</h4>
                <ul className="list-disc pl-5">{group.questions.map((q) => <li key={q.index}>{q.text}</li>)}</ul>
              </div>
            ))}</>}
            {qs.length > 0 && todo.length === 0 && <p>✅ All {qs.length} questions mastered</p>}
            {d.tips && <p><b>Remember:</b> {d.tips}</p>}
          </div>
        );
      })}
    </section>
  );
}

function QuestionCategorySelect({ category, label, onChange }: { category: QuestionCategory; label: string; onChange: (category: QuestionCategory) => void }) {
  return <Select value={category} onValueChange={(value) => {
    const match = QUESTION_CATEGORIES.find((c) => c.value === value);
    if (match) onChange(match.value);
  }}>
    <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
    <SelectContent>{QUESTION_CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
  </Select>;
}

function InterviewCard({ r, onDelete, onEdit, onToggle }: { r: Row; onDelete: () => void; onEdit: () => void; onToggle: (i: number) => void }) {
  const d = parse<Interview>(r.content);
  if (!d) return null;
  const questions = questionItems(d);
  const mastered = new Set(d.mastered ?? []);
  const done = questions.filter((_, i) => mastered.has(i)).length;
  const navigate = useNavigate();
  const share = () => {
    const qs = questions.map((q) => `• ${q.text}`).join("\n");
    const content = [d.role && `Role: ${d.role}`, d.rounds && `Process: ${d.rounds}`, d.topics && `Topics: ${d.topics}`, qs && `Questions asked:\n${qs}`, d.tips && `Tip: ${d.tips}`].filter(Boolean).join("\n\n");
    sessionStorage.setItem("huntbro_feed_draft", JSON.stringify({ title: `Interview experience${d.role ? ` · ${d.role}` : ""}`, content, company: "", category: "interview" }));
    toast.success("Draft ready — company name left out for privacy. Review before posting.");
    navigate({ to: "/community" });
  };
  const days = d.rehire ? Math.ceil((new Date(d.rehire).getTime() - Date.now()) / 86400000) : null;
  return (
    <article className="space-y-2 rounded-2xl border bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{r.company}{d.role && ` · ${d.role}`}</h3>
          <p className="text-xs text-muted-foreground">{d.date || r.created_at.slice(0, 10)} · {d.outcome}</p>
        </div>
        <div className="flex">
          <Button size="icon" variant="ghost" onClick={share} aria-label="Share to Hunter Feed"><Share2 className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" onClick={onEdit} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" onClick={onDelete} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
        </div>
      </div>
      {days !== null && (
        <p className={cn("inline-block rounded-full border px-2 py-0.5 text-xs", days <= 30 ? "border-primary/50 bg-primary/10" : "bg-muted/40")}>
          {days > 0 ? `Re-apply window in ${days} days — practise these!` : "Re-apply window open now"}
        </p>
      )}
      {d.rounds && <p className="text-sm"><b>Process:</b> {d.rounds}</p>}
      {d.topics && (
        <div className="flex flex-wrap gap-1">
          {d.topics.split(",").map((t) => t.trim()).filter(Boolean).map((t) => <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-xs">{t}</span>)}
        </div>
      )}
      {questions.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">{questions.length} question{questions.length > 1 ? "s" : ""} · {done} mastered</summary>
          <ul className="mt-2 space-y-1">
            {questions.map((q, i) => (
              <li key={i}>
                <label className="flex cursor-pointer items-start gap-2">
                  <input type="checkbox" className="mt-1 h-4 w-4" checked={mastered.has(i)} onChange={() => onToggle(i)} />
                  <span className="min-w-0 break-words"><span className={cn(mastered.has(i) && "text-muted-foreground line-through")}>{q.text}</span><span className="ml-2 inline-block rounded border bg-muted px-1.5 py-0.5 text-xs">{QUESTION_CATEGORIES.find((c) => c.value === q.category)?.label}</span></span>
                </label>
              </li>
            ))}
          </ul>
        </details>
      )}
      {d.tips && <p className="text-sm"><b>Next time:</b> {d.tips}</p>}
      {d.date && <InterviewCalendarMenu event={{ id: r.id, title: `${r.company ?? "Interview"}${d.role ? ` · ${d.role}` : ""}`, start: d.date, allDay: true, description: d.rounds }} />}
    </article>
  );
}

function StarCard({ r, onDelete, onEdit }: { r: Row; onDelete: () => void; onEdit: () => void }) {
  const d = parse<Star>(r.content);
  if (!d) return null;
  const text = `Situation: ${d.situation}\nTask: ${d.task}\nAction: ${d.action}\nResult: ${d.result}`;
  return (
    <article className="space-y-2 rounded-2xl border bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold">⭐ {d.title}</h3>
        <div className="flex">
          <Button size="icon" variant="ghost" aria-label="Copy" onClick={() => { navigator.clipboard.writeText(text); toast.success("Copied"); }}><Copy className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" onClick={onEdit} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" onClick={onDelete} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
        </div>
      </div>
      <dl className="grid gap-1 text-sm">
        {(["situation", "task", "action", "result"] as const).map((k) => d[k] && (
          <div key={k}><dt className="inline font-medium capitalize">{k}: </dt><dd className="inline">{d[k]}</dd></div>
        ))}
      </dl>
    </article>
  );
}
