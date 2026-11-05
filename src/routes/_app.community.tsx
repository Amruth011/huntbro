import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MessagesSquare, Trash2, MessageCircle, PenLine, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/community")({
  errorComponent: ({ error }) => <RouteError error={error} title="Community failed to load" />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({
    meta: [
      { title: "Hunter Feed — Huntbro" },
      { name: "description", content: "Honest, anonymous job and workplace stories from fellow hunters. Post, react and talk it through." },
      { property: "og:title", content: "Community — Huntbro" },
      { property: "og:description", content: "Brutally honest job experiences, shared anonymously, discussed openly." },
    ],
  }),
  component: Community,
});

type Category = "vent" | "win" | "layoff" | "interview" | "advice" | "general";
type Reaction = "relatable" | "support" | "fire" | "helpful";
type Post = { id: string; user_id: string; is_anonymous: boolean; author_alias: string; category: Category; company: string | null; role: string | null; title: string; content: string; created_at: string };
type Comment = { id: string; post_id: string; user_id: string; author_alias: string; content: string; created_at: string };
type Rx = { id: string; post_id: string; user_id: string; reaction_type: Reaction };

const CATS: Record<Category, string> = {
  general: "💬 General", vent: "🌧️ Vent", win: "🚀 Win", layoff: "🛡️ Layoff", interview: "🎯 Interview", advice: "💡 Advice",
};
const RX: Record<Reaction, string> = { relatable: "🤝", support: "❤️", fire: "🔥", helpful: "💡" };

const db = supabase as unknown as { from: (t: string) => any };

function ago(d: string) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

function Community() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [cat, setCat] = useState<Category>("general");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [company, setCompany] = useState("");
  const [anon, setAnon] = useState(true);
  const [alias, setAlias] = useState("");
  const [filter, setFilter] = useState<Category | "all">("all");
  const [composing, setComposing] = useState(false);

  const feed = useQuery({
    queryKey: ["community", filter],
    enabled: !!user,
    queryFn: async () => {
      let q = db.from("community_posts").select("*").order("created_at", { ascending: false }).limit(50);
      if (filter !== "all") q = q.eq("category", filter);
      const { data, error } = await q;
      if (error) throw error;
      const posts = (data ?? []) as Post[];
      const ids = posts.map((p) => p.id);
      if (!ids.length) return { posts, rx: [] as Rx[], counts: {} as Record<string, number> };
      const [r, c] = await Promise.all([
        db.from("community_reactions").select("*").in("post_id", ids),
        db.from("community_comments").select("post_id").in("post_id", ids),
      ]);
      const counts: Record<string, number> = {};
      for (const x of (c.data ?? []) as { post_id: string }[]) counts[x.post_id] = (counts[x.post_id] ?? 0) + 1;
      return { posts, rx: (r.data ?? []) as Rx[], counts };
    },
  });

  const post = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("community_posts").insert({
        user_id: user!.id, category: cat, title: title.trim(), content: content.trim(),
        company: company.trim() || null, is_anonymous: anon,
        author_alias: anon ? "Anonymous Hunter" : alias.trim() || "Hunter",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle(""); setContent(""); setCompany(""); setComposing(false);
      toast.success("Posted to the community");
      qc.invalidateQueries({ queryKey: ["community"] });
    },
    onError: (e: Error) => toast.error("Couldn't post: " + e.message),
  });

  const react = useMutation({
    mutationFn: async ({ postId, type, mine }: { postId: string; type: Reaction; mine?: Rx }) => {
      const res = mine
        ? await db.from("community_reactions").delete().eq("id", mine.id)
        : await db.from("community_reactions").insert({ post_id: postId, user_id: user!.id, reaction_type: type });
      if (res.error) throw res.error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community"] }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("community_posts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community"] }),
  });

  const canPost = title.trim().length > 2 && content.trim().length > 5 && !post.isPending;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-3 py-4 pb-28 sm:px-4 md:py-8">
      <header className="flex min-w-0 items-center gap-3">
        <MessagesSquare className="h-6 w-6 shrink-0 text-primary" />
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold sm:text-2xl">Hunter Feed</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">Raw, honest job stories. Anonymous by default.</p>
        </div>
      </header>

      <HuntPulse />

      {!composing ? (
        <button type="button" onClick={() => setComposing(true)}
          className="flex w-full items-center gap-3 rounded-2xl border bg-card p-4 text-left text-sm text-muted-foreground active:scale-[0.99]">
          <PenLine className="h-5 w-5 shrink-0 text-primary" /> Share what really happened at your job or interview…
        </button>
      ) : (
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {(Object.keys(CATS) as Category[]).map((k) => (
            <Button key={k} size="sm" type="button" className="shrink-0" variant={cat === k ? "default" : "outline"} onClick={() => setCat(k)}>{CATS[k]}</Button>
          ))}
        </div>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title — e.g. 4 rounds then ghosted at…" maxLength={140} />
        <Textarea rows={4} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Share the honest experience. Avoid naming individual people." maxLength={5000} />
        <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company (optional)" maxLength={100} />
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" className="h-4 w-4" checked={anon} onChange={(e) => setAnon(e.target.checked)} /> Post anonymously
          </label>
          {!anon && <Input className="max-w-xs" value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="Display name" maxLength={40} />}
        </div>
        <p className="text-xs text-muted-foreground">Public to all HuntBro users. For private notes, use Wins &amp; Vents.</p>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <Button variant="ghost" onClick={() => setComposing(false)}>Cancel</Button>
          <Button disabled={!canPost} onClick={() => post.mutate()}>{post.isPending ? "Posting…" : "Post"}</Button>
        </div>
      </section>
      )}

      <div className="sticky top-0 z-10 -mx-3 flex gap-2 overflow-x-auto bg-background/90 px-3 py-2 backdrop-blur sm:-mx-4 sm:px-4">
        {(["all", ...Object.keys(CATS)] as (Category | "all")[]).map((f) => (
          <Button key={f} size="sm" className="shrink-0 rounded-full" variant={filter === f ? "secondary" : "ghost"} onClick={() => setFilter(f)}>
            {f === "all" ? "For you" : CATS[f]}
          </Button>
        ))}
      </div>

      {feed.isError && <p className="text-sm text-destructive">Couldn't load the feed.</p>}
      {feed.isSuccess && feed.data.posts.length === 0 && (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">No posts yet — be the first to share.</p>
      )}
      <div className="space-y-3">
        {feed.data?.posts.map((p) => (
          <PostCard key={p.id} p={p} userId={user?.id} rx={feed.data!.rx.filter((r) => r.post_id === p.id)}
            commentCount={feed.data!.counts[p.id] ?? 0}
            onReact={(type, mine) => react.mutate({ postId: p.id, type, mine })}
            onDelete={() => remove.mutate(p.id)} />
        ))}
      </div>
    </div>
  );
}

function PostCard({ p, userId, rx, commentCount, onReact, onDelete }: {
  p: Post; userId?: string; rx: Rx[]; commentCount: number;
  onReact: (t: Reaction, mine?: Rx) => void; onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <article className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="min-w-0 truncate">{CATS[p.category]} · {p.author_alias}{p.company ? ` · ${p.company}` : ""} · {ago(p.created_at)}</span>
        {p.user_id === userId && (
          <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Delete post" onClick={onDelete}><Trash2 className="h-4 w-4" /></Button>
        )}
      </div>
      <h2 className="mt-1 break-words text-base font-semibold">{p.title}</h2>
      <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed sm:text-sm">{p.content}</p>
      <div className="mt-3 flex flex-wrap items-center gap-1">
        {(Object.keys(RX) as Reaction[]).map((t) => {
          const list = rx.filter((r) => r.reaction_type === t);
          const mine = list.find((r) => r.user_id === userId);
          return (
            <Button key={t} size="sm" variant="ghost" aria-label={t} className={cn("h-10 px-3 sm:h-8 sm:px-2", mine && "bg-primary/10 text-primary")} onClick={() => onReact(t, mine)}>
              {RX[t]} {list.length || ""}
            </Button>
          );
        })}
        <Button size="sm" variant="ghost" className="ml-auto h-8" onClick={() => setOpen((o) => !o)}>
          <MessageCircle className="mr-1 h-4 w-4" /> {commentCount}
        </Button>
      </div>
      {open && <Comments postId={p.id} userId={userId} />}
    </article>
  );
}

function Comments({ postId, userId }: { postId: string; userId?: string }) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [anon, setAnon] = useState(true);
  const list = useQuery({
    queryKey: ["community-comments", postId],
    queryFn: async () => {
      const { data, error } = await db.from("community_comments").select("*").eq("post_id", postId).order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Comment[];
    },
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["community-comments", postId] }); qc.invalidateQueries({ queryKey: ["community"] }); };
  const add = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("community_comments").insert({
        post_id: postId, user_id: userId, content: text.trim(), is_anonymous: anon, author_alias: anon ? "Anonymous Hunter" : "Hunter",
      });
      if (error) throw error;
    },
    onSuccess: () => { setText(""); refresh(); },
    onError: (e: Error) => toast.error("Couldn't comment: " + e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.from("community_comments").delete().eq("id", id); if (error) throw error; },
    onSuccess: refresh,
  });
  return (
    <div className="mt-3 space-y-2 border-t pt-3">
      {list.data?.map((c) => (
        <div key={c.id} className="rounded-lg bg-muted/40 p-2 text-sm">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{c.author_alias} · {ago(c.created_at)}</span>
            {c.user_id === userId && <button aria-label="Delete comment" onClick={() => del.mutate(c.id)}><Trash2 className="h-3.5 w-3.5" /></button>}
          </div>
          <p className="whitespace-pre-wrap">{c.content}</p>
        </div>
      ))}
      <div className="flex gap-2">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add to the conversation…" maxLength={2000}
          onKeyDown={(e) => { if (e.key === "Enter" && text.trim()) add.mutate(); }} />
        <Button disabled={!text.trim() || add.isPending} onClick={() => add.mutate()}>Reply</Button>
      </div>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} /> Reply anonymously
      </label>
    </div>
  );
}

function HuntPulse() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["hunt-pulse", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => {
      const { data } = await db.from("jobs").select("status,applied_date");
      const jobs = (data ?? []) as { status: string | null; applied_date: string | null }[];
      const now = new Date();
      const monday = new Date(now); monday.setUTCHours(0, 0, 0, 0);
      monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
      const week = jobs.filter((j) => j.applied_date && new Date(j.applied_date) >= monday).length;
      const active = jobs.filter((j) => !/reject|ghost|withdraw|offer/i.test(j.status ?? "")).length;
      return { total: jobs.length, week, active };
    },
  });
  const d = q.data;
  return (
    <Link to="/dashboard" className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-primary/5 p-3 active:scale-[0.99]">
      <div className="flex min-w-0 gap-4 overflow-x-auto text-sm">
        <span className="shrink-0"><b>{d?.week ?? "–"}</b> <span className="text-muted-foreground">this week</span></span>
        <span className="shrink-0"><b>{d?.active ?? "–"}</b> <span className="text-muted-foreground">active</span></span>
        <span className="shrink-0"><b>{d?.total ?? "–"}</b> <span className="text-muted-foreground">tracked</span></span>
      </div>
      <span className="flex shrink-0 items-center text-sm font-medium text-primary">My jobs <ArrowRight className="ml-1 h-4 w-4" /></span>
    </Link>
  );
}
