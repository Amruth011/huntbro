import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MessagesSquare, Trash2, MessageCircle, PenLine, ArrowRight, ArrowUp, Share2, SmilePlus, Send, Bookmark, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { DailyRoutine } from "@/components/DailyRoutine";
import { CompanyScoreboard } from "@/components/CompanyScoreboard";
import { mergeBookmarks, toggleBookmark } from "@/lib/feed-bookmarks";
import { hunterBadges, encodeHunterPost, decodeHunterPost } from "@/lib/hunter-badges";

export const Route = createFileRoute("/_app/community")({
  errorComponent: ({ error }) => <RouteError error={error} title="Community failed to load" />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({
    meta: [
      { title: "Hunter Feed — Huntbro" },
      { name: "description", content: "Honest, anonymous job and workplace stories from fellow hunters. Post, react and talk it through." },
      { property: "og:title", content: "Community — Huntbro" },
      { property: "og:description", content: "Brutally honest job experiences, shared anonymously, discussed openly." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Community,
});

type Category = "vent" | "win" | "layoff" | "interview" | "advice" | "referral" | "general";
type Reaction = "relatable" | "support" | "fire" | "helpful";
type Post = { id: string; user_id: string; is_anonymous: boolean; author_alias: string; category: Category; company: string | null; role: string | null; title: string; content: string; created_at: string };
type Comment = { id: string; post_id: string; user_id: string; author_alias: string; content: string; created_at: string };
type Rx = { id: string; post_id: string; user_id: string; reaction_type: Reaction };

const CATS: Record<Category, string> = {
  general: "💬 General", vent: "🌧️ Vent", win: "🚀 Win", layoff: "🛡️ Layoff", interview: "🎯 Interview", advice: "💡 Advice", referral: "🤝 Referral",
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
  const [attachBadges, setAttachBadges] = useState(false);
  const milestones = useQuery({
    queryKey: ["hunter-badges", user?.id], enabled: !!user,
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await db.from("jobs").select("status,applied_date").eq("user_id", user.id);
      if (error) throw error;
      return hunterBadges(data ?? []);
    },
  });
  const [filter, setFilter] = useState<Category | "all">("all");
  const [composing, setComposing] = useState(false);
  const [sort, setSort] = useState<"new" | "top">("new");
  const [q, setQ] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem("huntbro_composer_draft") || "null");
      if (d && (d.title || d.content) && !sessionStorage.getItem("huntbro_feed_draft")) {
        setTitle(d.title ?? ""); setContent(d.content ?? ""); setCompany(d.company ?? ""); if (d.cat) setCat(d.cat); setComposing(true);
      }
    } catch { /* ignore */ }
    setDraftReady(true);
  }, []);
  useEffect(() => {
    if (!draftReady) return;
    if (title || content || company) localStorage.setItem("huntbro_composer_draft", JSON.stringify({ title, content, company, cat }));
    else localStorage.removeItem("huntbro_composer_draft");
  }, [title, content, company, cat, draftReady]);
  const [saved, setSaved] = useState<string[]>([]);
  useEffect(() => {
    let local: string[] = [];
    try { local = mergeBookmarks(JSON.parse(localStorage.getItem("huntbro_saved_feed_posts") || "[]")); setSaved(local); } catch { /* ignore */ }
    supabase.auth.getUser().then(({ data }) => {
      const remote = data.user?.user_metadata?.saved_feed_posts;
      if (!data.user) return;
      const merged = mergeBookmarks(remote, local);
      setSaved(merged);
      localStorage.setItem("huntbro_saved_feed_posts", JSON.stringify(merged));
      if (merged.length !== (Array.isArray(remote) ? remote.length : 0)) void supabase.auth.updateUser({ data: { saved_feed_posts: merged } });
    }).catch(() => { /* offline: keep device copy */ });
    try {
      const draft = sessionStorage.getItem("huntbro_feed_draft");
      if (draft) {
        sessionStorage.removeItem("huntbro_feed_draft");
        const d = JSON.parse(draft) as { title?: string; content?: string; company?: string; category?: Category };
        setTitle(d.title ?? ""); setContent(d.content ?? ""); setCompany(d.company ?? "");
        if (d.category) setCat(d.category);
        setAnon(true); setComposing(true);
      }
    } catch { /* ignore */ }
  }, []);
  const [focusPost, setFocusPost] = useState<string | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("post") || window.location.hash.replace("#post-", "") || null;
    if (id) setFocusPost(id);
  }, []);
  const toggleSave = (id: string) => setSaved((s) => {
    const next = toggleBookmark(s, id);
    localStorage.setItem("huntbro_saved_feed_posts", JSON.stringify(next));
    if (user) void supabase.auth.updateUser({ data: { saved_feed_posts: next } }).then(({ error }) => { if (error) toast.error("Saved on this device only — will sync later"); });
    toast.success(s.includes(id) ? "Removed from saved" : "Saved for later");
    return next;
  });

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
      if (r.error) throw r.error;
      if (c.error) throw c.error;
      const counts: Record<string, number> = {};
      for (const x of (c.data ?? []) as { post_id: string }[]) counts[x.post_id] = (counts[x.post_id] ?? 0) + 1;
      return { posts, rx: (r.data ?? []) as Rx[], counts };
    },
  });

  const post = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sign in to post");
      const { error } = await db.from("community_posts").insert({
        user_id: user.id, category: cat, title: title.trim(), content: encodeHunterPost(content.trim(), attachBadges ? milestones.data ?? [] : []),
        company: company.trim() || null, is_anonymous: anon,
        author_alias: anon ? "Anonymous Hunter" : alias.trim() || "Hunter",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle(""); setContent(""); setCompany(""); setComposing(false); setAttachBadges(false);
      toast.success("Posted to the community");
      qc.invalidateQueries({ queryKey: ["community"] });
    },
    onError: (e: Error) => toast.error("Couldn't post: " + e.message),
  });

  const react = useMutation({
    mutationFn: async ({ postId, type, mine }: { postId: string; type: Reaction; mine?: Rx }) => {
      if (!user) throw new Error("Sign in to react");
      const res = mine
        ? await db.from("community_reactions").delete().eq("id", mine.id)
        : await db.from("community_reactions").insert({ post_id: postId, user_id: user.id, reaction_type: type });
      if (res.error) throw res.error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community"] }),
    onError: (e: Error) => toast.error("Couldn't react: " + e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("community_posts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community"] }),
  });

  const canPost = title.trim().length > 2 && content.trim().length > 5 && !post.isPending;
  const needle = q.trim().toLowerCase();
  const votesOf = (id: string) => feed.data?.rx.filter((r) => r.post_id === id && r.reaction_type === "relatable").length ?? 0;
  useEffect(() => {
    if (!focusPost || !feed.data) return;
    const el = document.getElementById(`post-${focusPost}`);
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); el.classList.add("ring-2", "ring-primary"); setTimeout(() => el.classList.remove("ring-2", "ring-primary"), 2500); }
    setFocusPost(null);
  }, [focusPost, feed.data]);
  const visible = [...(feed.data?.posts ?? [])]
    .filter((p) => !savedOnly || saved.includes(p.id))
    .filter((p) => !verifiedOnly || decodeHunterPost(p.content).badges.length > 0)
    .filter((p) => !needle || [p.title, decodeHunterPost(p.content).body, p.company, p.role].join(" ").toLowerCase().includes(needle))
    .sort((a, b) => (sort === "new" ? 0 : votesOf(b.id) - votesOf(a.id)));

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-3 py-4 pb-28 sm:px-4 md:py-8">
      <header className="flex min-w-0 items-center gap-3">
        <MessagesSquare className="h-6 w-6 shrink-0 text-primary" />
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold sm:text-2xl">Hunter Feed</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">Raw, honest job stories. Anonymous by default.</p>
        </div>
      </header>

      <DailyRoutine />
      <HuntPulse />
      <CompanyScoreboard posts={feed.data?.posts ?? []} onPick={(c) => { setFilter("all"); setQ(c); }} />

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
        {cat === "referral" && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" type="button" variant="secondary" onClick={() => { setTitle(`Looking for a referral at ${company || "[Company]"}`); setContent("Role: \nExperience: \nWhy I'm a fit: \nHappy to share my resume in comments."); }}>🙋 Ask for referral</Button>
            <Button size="sm" type="button" variant="secondary" onClick={() => { setTitle(`Offering referrals at ${company || "[Company]"}`); setContent("Teams hiring: \nRoles: \nComment with your role + experience and I'll reach out."); }}>🎁 Offer referral</Button>
          </div>
        )}
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title — e.g. 4 rounds then ghosted at…" maxLength={140} />
        <Textarea id="feed-composer-body" rows={4} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Share the honest experience. Avoid naming individual people." maxLength={5000} />
        <div className="-mt-2 flex items-center justify-between gap-2">
          <Button size="sm" type="button" variant="outline" title="Select a company or name in your text, then tap to hide it" onClick={() => {
            const el = document.getElementById("feed-composer-body") as HTMLTextAreaElement | null;
            if (!el || el.selectionStart === el.selectionEnd) { toast("Select the words you want to hide first"); return; }
            setContent(content.slice(0, el.selectionStart) + "[Redacted]" + content.slice(el.selectionEnd));
          }}>🛡️ Redact selection</Button>
          <p className="text-right text-xs tabular-nums text-muted-foreground">{content.length}/5000</p>
        </div>
        <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company (optional)" maxLength={100} />
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" className="h-4 w-4" checked={anon} onChange={(e) => setAnon(e.target.checked)} /> Post anonymously
          </label>
          {!anon && <Input className="max-w-xs" value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="Display name" maxLength={40} />}
        </div>
        <p className="text-xs text-muted-foreground">Public to all HuntBro users. For private notes, use Wins &amp; Vents.</p>
        {!!milestones.data?.length && <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={attachBadges} onChange={(e) => setAttachBadges(e.target.checked)} />
          <span>Include Hunter badges<span className="block text-xs text-muted-foreground">{milestones.data.join(" · ")} · Self-reported tracker snapshot. No company or identity shared.</span></span>
        </label>}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <Button variant="ghost" onClick={() => setComposing(false)}>Cancel</Button>
          <Button disabled={!canPost} onClick={() => post.mutate()}>{post.isPending ? "Posting…" : "Post"}</Button>
        </div>
      </section>
      )}

      <div className="sticky top-0 z-10 -mx-3 flex gap-2 overflow-x-auto bg-background/90 px-3 py-2 backdrop-blur sm:-mx-4 sm:px-4">
        {(["all", ...Object.keys(CATS)] as (Category | "all")[]).map((f) => (
          <Button key={f} size="sm" className="shrink-0 rounded-full" variant={!savedOnly && filter === f ? "secondary" : "ghost"} onClick={() => { setSavedOnly(false); setVerifiedOnly(false); setFilter(f); }}>
            {f === "all" ? "For you" : CATS[f]}
          </Button>
        ))}
        <Button size="sm" className="shrink-0 rounded-full" variant={savedOnly ? "secondary" : "ghost"} aria-pressed={savedOnly} onClick={() => setSavedOnly((v) => !v)}>
          🔖 Saved{saved.length ? ` (${saved.length})` : ""}
        </Button>
        <Button size="sm" className="shrink-0 rounded-full" variant={verifiedOnly ? "secondary" : "ghost"} aria-pressed={verifiedOnly} onClick={() => setVerifiedOnly((v) => !v)} title="Posts with self-reported Hunter badges">
          🎖️ Hunters
        </Button>
      </div>

      {feed.isError && <div className="flex items-center gap-2 text-sm text-destructive">Couldn't load the feed.<Button variant="ghost" onClick={() => feed.refetch()}>Retry</Button></div>}
      {feed.isPending && (
        <div className="space-y-3" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className="animate-pulse space-y-3 rounded-2xl border bg-card p-5">
              <div className="flex items-center gap-2.5"><div className="h-9 w-9 rounded-full bg-muted" /><div className="h-3 w-32 rounded bg-muted" /></div>
              <div className="h-4 w-3/4 rounded bg-muted" /><div className="h-3 w-full rounded bg-muted" /><div className="h-3 w-5/6 rounded bg-muted" />
            </div>
          ))}
        </div>
      )}
      {feed.isSuccess && feed.data.posts.length === 0 && (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">No posts yet — be the first to share.</p>
      )}
      <div className="space-y-3">
        {feed.data && feed.data.posts.length > 1 && (
          <div className="flex items-center justify-end gap-1 text-sm">
            <div className="relative mr-auto w-full max-w-xs">
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company, role, words…" aria-label="Search posts" className="h-9 rounded-full pr-9" />
              {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"><X className="h-4 w-4" /></button>}
            </div>
            {(["new", "top"] as const).map((s) => (
              <Button key={s} size="sm" variant={sort === s ? "secondary" : "ghost"} className="rounded-full" aria-pressed={sort === s} onClick={() => setSort(s)}>
                {s === "new" ? "🆕 New" : "⬆️ Top"}
              </Button>
            ))}
          </div>
        )}
        {feed.isSuccess && feed.data.posts.length > 0 && visible.length === 0 && (
          <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            {savedOnly && !q.trim() ? "No saved posts yet — tap the bookmark on any post to keep it here." : `No stories match "${q.trim()}".`}
            {q.trim() && <div><Button variant="ghost" size="sm" className="mt-2" onClick={() => setQ("")}>Clear search</Button></div>}
          </div>
        )}
        {visible.map((p) => (
          <PostCard key={p.id} p={p} userId={user?.id} saved={saved.includes(p.id)} onSave={() => toggleSave(p.id)} rx={feed.data?.rx.filter((r) => r.post_id === p.id) ?? []}
            commentCount={feed.data?.counts[p.id] ?? 0}
            reacting={react.isPending && react.variables?.postId === p.id}
            onReact={(type, mine) => react.mutate({ postId: p.id, type, mine })}
            onDelete={() => remove.mutate(p.id)}
            onCompany={(c) => { setQ(c); setSavedOnly(false); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
        ))}
      </div>
    </div>
  );
}

function PostCard({ p, userId, rx, commentCount, reacting, onReact, onDelete, saved, onSave, onCompany }: {
  p: Post; userId?: string; rx: Rx[]; commentCount: number; saved: boolean; onSave: () => void; onCompany: (c: string) => void;
  reacting: boolean;
  onReact: (t: Reaction, mine?: Rx) => void; onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const story = decodeHunterPost(p.content);
  const long = story.body.length > 420 || story.body.split("\n").length > 8;
  const votes = rx.filter((r) => r.reaction_type === "relatable");
  const myVote = votes.find((r) => r.user_id === userId);
  const share = async () => {
    const url = `${window.location.origin}/community?post=${p.id}`;
    try {
      if (navigator.share) await navigator.share({ title: p.title, url });
      else { await navigator.clipboard.writeText(url); toast.success("Post link copied"); }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) toast.error("Couldn't share this post");
    }
  };
  return (
    <article id={`post-${p.id}`} className="scroll-mt-20 rounded-2xl border bg-card p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={p.author_alias} />
          <div className="min-w-0 text-xs leading-tight">
            <div className="truncate font-medium text-foreground">{p.author_alias}{p.user_id === userId && <span className="ml-1 text-primary">· you</span>}</div>
            <div className="truncate text-muted-foreground">{p.company && <><Button type="button" variant="link" size="sm" onClick={() => { if (p.company) onCompany(p.company); }} title={`See all posts about ${p.company}`} className="h-auto p-0 text-xs">{p.company}</Button> · </>}{ago(p.created_at)}</div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">{CATS[p.category]}</span>
          {p.user_id === userId && (
            <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Delete post" onClick={() => { if (confirm("Delete this post?")) onDelete(); }}><Trash2 className="h-4 w-4" /></Button>
          )}
        </div>
      </div>
      <h2 className="mt-3 break-words text-base font-semibold sm:text-lg">{p.title}</h2>
      {story.badges.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{story.badges.map((badge) => <span key={badge} className="rounded-md border bg-secondary px-2 py-1 text-xs" title="Self-reported tracker snapshot at posting. Not independently verified employment.">{badge} · self-reported</span>)}</div>}
      <p className={cn("mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed sm:text-sm", long && !expanded && "line-clamp-6")}>{story.body}</p>
      {long && <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-1 text-sm font-medium text-primary hover:underline">{expanded ? "Show less" : "Read more"}</button>}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
        <Button variant="secondary" className={cn("h-11 min-w-16 rounded-full px-3 shadow-none motion-safe:active:scale-95", myVote && "bg-primary/10 text-primary")}
          aria-label={myVote ? "Remove upvote" : "Upvote"} aria-pressed={!!myVote} title={myVote ? "Remove upvote" : "Upvote · Relatable"}
          disabled={!userId || reacting} onClick={() => onReact("relatable", myVote)}>
          <ArrowUp className="h-5 w-5" /><span className="min-w-3 tabular-nums">{votes.length}</span>
        </Button>
        <Button variant="secondary" className="h-11 rounded-full px-3 shadow-none" aria-label={`${open ? "Hide" : "Show"} comments (${commentCount})`}
          aria-expanded={open} aria-controls={`comments-${p.id}`} onClick={() => setOpen((o) => !o)}>
          <MessageCircle /><span className="tabular-nums">{commentCount}</span><span className="hidden sm:inline">Comments</span>
        </Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="secondary" className="h-11 rounded-full px-3 shadow-none" aria-label="More reactions" title="More reactions"><SmilePlus /><span className="hidden sm:inline">React</span></Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-2">
            <div className="flex gap-1">
        {(["support", "fire", "helpful"] as Reaction[]).map((t) => {
          const list = rx.filter((r) => r.reaction_type === t);
          const mine = list.find((r) => r.user_id === userId);
          return (
            <Button key={t} variant="ghost" aria-label={t} aria-pressed={!!mine} title={t} disabled={!userId || reacting} className={cn("h-11 px-3", mine && "bg-primary/10 text-primary")} onClick={() => onReact(t, mine)}>
              {RX[t]} <span className="tabular-nums">{list.length}</span>
            </Button>
          );
        })}
            </div>
          </PopoverContent>
        </Popover>
        <Button variant="ghost" className={cn("ml-auto h-11 rounded-full px-3", saved && "text-primary")} aria-label={saved ? "Remove from saved" : "Save post"} aria-pressed={saved} onClick={onSave}>
          <Bookmark className={cn(saved && "fill-current")} />
        </Button>
        <Button variant="ghost" className="h-11 rounded-full px-3" aria-label="Share post" onClick={share}>
          <Share2 /><span className="hidden sm:inline">Share</span>
        </Button>
      </div>
      {rx.some((r) => r.reaction_type !== "relatable") && <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
        {(["support", "fire", "helpful"] as Reaction[]).map((t) => {
          const count = rx.filter((r) => r.reaction_type === t).length;
          return count ? <span key={t} title={t}>{RX[t]} {count}</span> : null;
        })}
      </div>}
      {open && <div id={`comments-${p.id}`}><Comments postId={p.id} userId={userId} /></div>}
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
      if (!userId) throw new Error("Sign in to comment");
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
    <div className="mt-4 space-y-4 border-t pt-4">
      <div className="flex items-center gap-2 text-sm font-medium"><MessageCircle className="h-4 w-4" /> Conversation</div>
      {list.isPending && <p className="text-sm text-muted-foreground">Loading comments…</p>}
      {list.isError && <div className="flex items-center gap-2 text-sm text-destructive">Couldn't load comments.<Button variant="ghost" onClick={() => list.refetch()}>Retry</Button></div>}
      {list.isSuccess && list.data.length === 0 && <p className="text-sm text-muted-foreground">No comments yet. Start the conversation.</p>}
      {list.data?.map((c) => (
        <div key={c.id} className="border-l-2 border-primary/20 pl-3 text-sm">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-2"><Avatar name={c.author_alias} small /><span className="font-medium text-foreground">{c.author_alias}</span> · {ago(c.created_at)}</span>
            {c.user_id === userId && <Button variant="ghost" size="icon" aria-label="Delete comment" disabled={del.isPending} onClick={() => del.mutate(c.id)}><Trash2 className="h-3.5 w-3.5" /></Button>}
          </div>
          <p className="whitespace-pre-wrap break-words leading-relaxed">{c.content}</p>
        </div>
      ))}
      <div className="space-y-2">
        <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && text.trim() && userId && !add.isPending) { e.preventDefault(); add.mutate(); } }} placeholder="Add to the conversation… (Ctrl/⌘ + Enter to send)" aria-label="Your comment" maxLength={2000} />
        <div className="flex justify-end"><Button className="h-11 rounded-full" disabled={!userId || !text.trim() || add.isPending} onClick={() => add.mutate()}><Send />{add.isPending ? "Sending…" : "Comment"}</Button></div>
      </div>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} /> Reply anonymously
      </label>
    </div>
  );
}

function Avatar({ name, small }: { name: string; small?: boolean }) {
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "H";
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary", small ? "h-6 w-6 text-[10px]" : "h-9 w-9 text-xs")}>
      {initials}
    </span>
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
