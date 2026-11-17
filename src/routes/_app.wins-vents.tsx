import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { HeartHandshake, Trash2, Pencil, Share2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/wins-vents")({
  errorComponent: ({ error }) => <RouteError error={error} title="Wins & Vents failed to load" />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Wins & Vents — Huntbro" },
      { name: "description", content: "A private space to celebrate job-hunt wins, vent the hard days, and keep your lessons." },
      { property: "og:title", content: "Wins & Vents — Huntbro" },
      { property: "og:description", content: "Your private job-hunt companion for the highs, lows and everything between." },
    ],
  }),
  component: WinsVents,
});

type Kind = "win" | "vent" | "learning" | "note" | "laidoff" | "struggle" | "milestone";
type Entry = { id: string; kind: Kind; content: string; company: string | null; created_at: string };

const KINDS: Record<Kind, { label: string; emoji: string; prompt: string; reply: string; tone: string }> = {
  win: {
    label: "Win", emoji: "🚀",
    prompt: "Promotions, shipped projects, offers or everyday breakthroughs. What happened, and what made it work?",
    reply: "Huge. Remember this feeling — you earned it. Write down what worked so you can do it again.",
    tone: "border-emerald-500/40 bg-emerald-500/10",
  },
  vent: {
    label: "Vent", emoji: "🌧️",
    prompt: "Layoffs, being let go, a tough boss, ghosting or rejections. Get it off your chest — no filters, nobody's judging.",
    reply: "That genuinely hurts, and it's okay to feel it. One 'no' says nothing about your worth. Rest — we go again tomorrow.",
    tone: "border-amber-500/40 bg-amber-500/10",
  },
  learning: {
    label: "Learning", emoji: "💡",
    prompt: "What did you learn? A question that stumped you, a mistake to skip next time…",
    reply: "Every lesson logged makes the next round easier. Future you says thanks.",
    tone: "border-sky-500/40 bg-sky-500/10",
  },
  note: {
    label: "Just a note", emoji: "☕",
    prompt: "Your energy, burnout, or thoughts about what's next in your career.",
    reply: "Showing up every day is most of the game. Proud of you for keeping at it.",
    tone: "border-border bg-muted/40",
  },
  laidoff: {
    label: "Laid Off", emoji: "🛡️",
    prompt: "If you were laid off or fired — this was not your fault. What happened, and how are you holding up?",
    reply: "Losing a job says nothing about your ability. Write it out, breathe, and we plan the next move together.",
    tone: "border-rose-500/40 bg-rose-500/10",
  },
  struggle: {
    label: "Workplace Struggle", emoji: "🥀",
    prompt: "A toxic boss, impossible deadlines, feeling stuck or unheard. Say it here — this space won't minimise it.",
    reply: "What you're carrying is real, and it's heavy. Naming it is the first step. You're not alone in this.",
    tone: "border-purple-500/40 bg-purple-500/10",
  },
  milestone: {
    label: "Career Milestone", emoji: "🏆",
    prompt: "A promotion, award, first client, tenure — any achievement worth marking. Log it so you never forget it.",
    reply: "A real milestone — take the win. You built this through skill and persistence, not luck.",
    tone: "border-yellow-500/40 bg-yellow-500/10",
  },
};

const db = supabase as unknown as { from: (t: string) => any };

function WinsVents() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [kind, setKind] = useState<Kind>("win");
  const [content, setContent] = useState("");
  const [company, setCompany] = useState("");
  const [filter, setFilter] = useState<Kind | "all">("all");
  const [lastReply, setLastReply] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editCompany, setEditCompany] = useState("");
  const navigate = useNavigate();
  const shareToFeed = (e: Entry) => {
    const catMap: Record<Kind, string> = { win: "win", milestone: "win", vent: "vent", struggle: "vent", laidoff: "layoff", learning: "advice", note: "general" };
    const first = e.content.split("\n")[0].slice(0, 80);
    sessionStorage.setItem("huntbro_feed_draft", JSON.stringify({
      title: first.length > 2 ? first : `${KINDS[e.kind].label}${e.company ? ` at ${e.company}` : ""}`,
      content: e.content, company: e.company ?? "", category: catMap[e.kind],
    }));
    toast.success("Opened in Hunter Feed — review, then post anonymously");
    navigate({ to: "/community" });
  };

  const entries = useQuery({
    queryKey: ["wins-vents", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await db.from("wins_vents").select("*").in("kind", ["win", "vent", "learning", "note", "laidoff", "struggle", "milestone"]).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Entry[];
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("wins_vents").insert({
        user_id: user!.id, kind, content: content.trim(), company: company.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setLastReply(KINDS[kind].reply);
      setContent(""); setCompany("");
      qc.invalidateQueries({ queryKey: ["wins-vents"] });
    },
    onError: (e: Error) => toast.error("Couldn't save: " + e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("wins_vents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["wins-vents"] }),
  });

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("wins_vents").update({ content: editText.trim(), company: editCompany.trim() || null }).eq("id", editId);
      if (error) throw error;
    },
    onSuccess: () => { setEditId(null); toast.success("Entry updated"); qc.invalidateQueries({ queryKey: ["wins-vents"] }); },
    onError: (e: Error) => toast.error("Couldn't update: " + e.message),
  });

  const list = (entries.data ?? []).filter((e) => filter === "all" || e.kind === filter);

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">
      <header className="rounded-2xl border bg-card p-6">
        <div className="flex items-center gap-3">
          <HeartHandshake className="h-7 w-7 text-primary" />
          <h1 className="text-2xl font-semibold">Wins &amp; Vents</h1>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Careers are a rollercoaster — whether you're job hunting, dealing with a layoff, struggling at work or
          celebrating a promotion. This is your private corner to celebrate the wins, vent the hard moments and keep
          the lessons you learn along the way. No LinkedIn polish, no judging — only you can
          see what you write here. Whatever you're feeling today, you're not doing this alone.
        </p>
      </header>

      <section className="space-y-4 rounded-2xl border bg-card p-6">
        <p className="font-medium">How's the hunt treating you today?</p>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(KINDS) as Kind[]).map((k) => (
            <Button key={k} type="button" variant={kind === k ? "default" : "outline"} size="sm"
              onClick={() => { setKind(k); setLastReply(null); }}>
              {KINDS[k].emoji} {KINDS[k].label}
            </Button>
          ))}
        </div>
        <Textarea rows={4} value={content} onChange={(e) => setContent(e.target.value)} placeholder={KINDS[kind].prompt} />
        <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company (optional)" />
        <Button disabled={!content.trim() || add.isPending} onClick={() => add.mutate()}>
          {add.isPending ? "Saving…" : "Save"}
        </Button>
        {lastReply && <div className={cn("rounded-xl border p-4 text-sm", KINDS[kind].tone)}>{lastReply}</div>}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {(["all", ...(Object.keys(KINDS) as Kind[])] as const).map((f) => (
            <Button key={f} size="sm" variant={filter === f ? "secondary" : "ghost"} onClick={() => setFilter(f)}>
              {f === "all" ? "All" : `${KINDS[f].emoji} ${KINDS[f].label}`}
            </Button>
          ))}
        </div>
        {entries.isError && <p className="text-sm text-destructive">Couldn't load your entries.</p>}
        {entries.isSuccess && list.length === 0 && (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            Nothing here yet. Your first win or vent will show up here.
          </p>
        )}
        {list.map((e) => (
          <article key={e.id} className={cn("rounded-xl border p-4", KINDS[e.kind]?.tone)}>
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {KINDS[e.kind]?.emoji} {KINDS[e.kind]?.label}
                {e.company ? ` · ${e.company}` : ""} · {new Date(e.created_at).toLocaleDateString()}
              </span>
              <span className="flex shrink-0 items-center">
                <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Share to Hunter Feed" title="Share to Hunter Feed (anonymous)" onClick={() => shareToFeed(e)}>
                  <Share2 className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Edit entry" onClick={() => { setEditId(e.id); setEditText(e.content); setEditCompany(e.company ?? ""); }}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Delete entry" onClick={() => { if (confirm("Delete this entry?")) remove.mutate(e.id); }}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </span>
            </div>
            {editId === e.id ? (
              <div className="mt-2 space-y-2">
                <Textarea rows={4} value={editText} onChange={(ev) => setEditText(ev.target.value)} aria-label="Edit entry" />
                <Input value={editCompany} onChange={(ev) => setEditCompany(ev.target.value)} placeholder="Company (optional)" />
                <div className="flex gap-2">
                  <Button size="sm" disabled={!editText.trim() || save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Saving…" : "Save"}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditId(null)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <p className="mt-2 whitespace-pre-wrap text-sm">{e.content}</p>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
