import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MessagesSquare, Trash2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/community")({
  errorComponent: ({ error }) => <RouteError error={error} title="Community failed to load" />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({
    meta: [
      { title: "Community — Huntbro" },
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
      setTitle(""); setContent(""); setCompany("");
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
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">
      <header className="rounded-2xl border bg-card p-6">
        <div className="flex items-center gap-3">
          <MessagesSquare className="h-7 w-7 text-primary" />
          <h1 className="text-2xl font-semibold">Community</h1>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Brutally honest job stories from people who've been there — interview processes, toxic managers, layoffs,
          offers and wins. Post anonymously or under a name, react, and talk it through in the comments. Want to keep
          something just for you? Use Wins &amp; Vents — it stays private.
        </p>
      </header>

      <section className="space-y-3 rounded-2xl border bg-card p-6">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(CATS) as Category[]).map((k) => (
            <Button key={k} size="sm" type="button" variant={cat === k ? "default" : "outline"} onClick={() => setCat(k)}>{CATS[k]}</Button>
          ))}
        </div>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title — e.g. 4 rounds then ghosted at…" maxLength={140} />
        <Textarea rows={4} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Share the honest experience. Avoid naming individual people." maxLength={5000} />
        <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company (optional)" maxLength={100} />
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} /> Post anonymously
          </label>
          {!anon && <Input className="max-w-xs" value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="Display name" maxLength={40} />}
        </div>
        <Button disabled={!canPost} onClick={() => post.mutate()}>{post.isPending ? "Posting…" : "Post publicly"}</Button>
      </section>

      <div className="flex flex-wrap gap-2">
        {(["all", ...Object.keys(CATS)] as (Category | "all")[]).map((f) => (
          <Button key={f} size="sm" variant={filter === f ? "secondary" : "ghost"} onClick={() => setFilter(f)}>
            {f === "all" ? "All" : CATS[f]}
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
    <article className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{CATS[p.category]} · {p.author_alias}{p.company ? ` · ${p.company}` : ""} · {ago(p.created_at)}</span>
        {p.user_id === userId && (
          <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Delete post" onClick={onDelete}><Trash2 className="h-4 w-4" /></Button>
        )}
      </div>
      <h2 className="mt-1 font-semibold">{p.title}</h2>
      <p className="mt-1 whitespace-pre-wrap text-sm">{p.content}</p>
      <div className="mt-3 flex flex-wrap items-center gap-1">
        {(Object.keys(RX) as Reaction[]).map((t) => {
          const list = rx.filter((r) => r.reaction_type === t);
          const mine = list.find((r) => r.user_id === userId);
          return (
            <Button key={t} size="sm" variant="ghost" aria-label={t} className={cn("h-8 px-2", mine && "bg-primary/10 text-primary")} onClick={() => onReact(t, mine)}>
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
