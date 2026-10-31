import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Trash2, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/interview-prep")({
  errorComponent: ({ error }) => <RouteError error={error} title="Interview Prep failed to load" />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({
    meta: [
      { title: "Interview Prep — Huntbro" },
      { name: "description", content: "Save interview questions, topics and rounds from every interview, and build STAR stories to practise." },
      { property: "og:title", content: "Interview Prep — Huntbro" },
      { property: "og:description", content: "Turn every interview — cracked or not — into practice for the next one." },
    ],
  }),
  component: InterviewPrep,
});

// Stored in the existing wins_vents table (kind "interview" / "star", content = JSON) — no new database setup.
const db = supabase as unknown as { from: (t: string) => any };
type Row = { id: string; kind: string; content: string; company: string | null; created_at: string };
type Interview = { role: string; date: string; outcome: string; rounds: string; topics: string; questions: string; tips: string; rehire: string };
type Star = { title: string; situation: string; task: string; action: string; result: string };

const parse = <T,>(s: string): T | null => { try { return JSON.parse(s) as T; } catch { return null; } };
const EMPTY_I: Interview = { role: "", date: "", outcome: "Not selected", rounds: "", topics: "", questions: "", tips: "", rehire: "" };
const EMPTY_S: Star = { title: "", situation: "", task: "", action: "", result: "" };

function InterviewPrep() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"vault" | "star">("vault");
  const [company, setCompany] = useState("");
  const [iv, setIv] = useState<Interview>(EMPTY_I);
  const [st, setSt] = useState<Star>(EMPTY_S);
  const [search, setSearch] = useState("");

  const rows = useQuery({
    queryKey: ["interview-prep", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await db.from("wins_vents").select("*").in("kind", ["interview", "star"]).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = tab === "vault"
        ? { kind: "interview", content: JSON.stringify(iv), company: company.trim() || null }
        : { kind: "star", content: JSON.stringify(st), company: null };
      const { error } = await db.from("wins_vents").insert({ user_id: user!.id, ...payload });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(tab === "vault" ? "Interview saved — future you will thank you" : "STAR story saved");
      setIv(EMPTY_I); setSt(EMPTY_S); setCompany("");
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

  const canSave = tab === "vault" ? !!company.trim() && !!(iv.questions.trim() || iv.topics.trim()) : !!st.title.trim() && !!st.action.trim();

  const field = (label: string, el: React.ReactNode) => (
    <label className="block space-y-1 text-sm"><span className="font-medium">{label}</span>{el}</label>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">
      <header className="rounded-2xl border bg-card p-6">
        <h1 className="text-2xl font-semibold">Interview Prep</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Didn't crack it? That interview still taught you something. Save the rounds, topics and exact questions asked,
          so you walk in ready when the same company hires again — or any company asks the same thing. Build STAR stories for behavioural rounds too.
        </p>
      </header>

      <div className="flex gap-2">
        {([["vault", "📒 Interview Vault"], ["star", "⭐ STAR Stories"]] as const).map(([k, l]) => (
          <Button key={k} variant={tab === k ? "default" : "outline"} size="sm" onClick={() => setTab(k)}>{l}</Button>
        ))}
      </div>

      <section className="space-y-3 rounded-2xl border bg-card p-6">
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
            {field("Questions they asked (one per line)", <Textarea rows={5} value={iv.questions} onChange={(e) => setIv({ ...iv, questions: e.target.value })} placeholder={"Explain the virtual DOM\nDesign a URL shortener\nTell me about a conflict with a teammate"} />)}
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
        <Button disabled={!canSave || save.isPending} onClick={() => save.mutate()}>Save</Button>
      </section>

      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tab === "vault" ? "Search by company, topic or question…" : "Search stories…"} />

      <div className="space-y-3">
        {list.length === 0 && <p className="text-sm text-muted-foreground">Nothing saved yet.</p>}
        {list.map((r) => tab === "vault" ? <InterviewCard key={r.id} r={r} onDelete={() => remove.mutate(r.id)} /> : <StarCard key={r.id} r={r} onDelete={() => remove.mutate(r.id)} />)}
      </div>
    </div>
  );
}

function InterviewCard({ r, onDelete }: { r: Row; onDelete: () => void }) {
  const d = parse<Interview>(r.content);
  if (!d) return null;
  const questions = d.questions.split("\n").map((s) => s.trim()).filter(Boolean);
  const days = d.rehire ? Math.ceil((new Date(d.rehire).getTime() - Date.now()) / 86400000) : null;
  return (
    <article className="space-y-2 rounded-2xl border bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{r.company}{d.role && ` · ${d.role}`}</h3>
          <p className="text-xs text-muted-foreground">{d.date || r.created_at.slice(0, 10)} · {d.outcome}</p>
        </div>
        <Button size="icon" variant="ghost" onClick={onDelete} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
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
          <summary className="cursor-pointer font-medium">{questions.length} question{questions.length > 1 ? "s" : ""} to practise</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5">{questions.map((q, i) => <li key={i}>{q}</li>)}</ol>
        </details>
      )}
      {d.tips && <p className="text-sm"><b>Next time:</b> {d.tips}</p>}
    </article>
  );
}

function StarCard({ r, onDelete }: { r: Row; onDelete: () => void }) {
  const d = parse<Star>(r.content);
  if (!d) return null;
  const text = `Situation: ${d.situation}\nTask: ${d.task}\nAction: ${d.action}\nResult: ${d.result}`;
  return (
    <article className="space-y-2 rounded-2xl border bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold">⭐ {d.title}</h3>
        <div className="flex">
          <Button size="icon" variant="ghost" aria-label="Copy" onClick={() => { navigator.clipboard.writeText(text); toast.success("Copied"); }}><Copy className="h-4 w-4" /></Button>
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
