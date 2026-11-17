import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute } from "@tanstack/react-router";
import { CardListSkeleton } from "@/components/Skeletons";
import { OutreachTabs } from "@/components/OutreachTabs";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { MessageSquareText, PlusCircle, Pencil, Trash2, Copy, Sparkles, Search, Mail, Linkedin, Instagram, Twitter, MessageCircle, Send } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { BUILT_IN_TEMPLATES, CHANNELS, PURPOSES } from "@/lib/built-in-templates";
import { undoableDelete } from "@/lib/undo";
import { EmptyState } from "@/components/EmptyState";

const channelIcon = (c: string) => {
  if (c.includes("LinkedIn")) return Linkedin;
  if (c === "Instagram") return Instagram;
  if (c.includes("Twitter")) return Twitter;
  if (c === "WhatsApp") return MessageCircle;
  if (c.includes("Gmail") || c === "Email") return Mail;
  return Send;
};

export const Route = createFileRoute("/_app/templates")({
  errorComponent: ({ error }) => <RouteError error={error} title="Templates failed to load" />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({ meta: [
      { property: "og:title", content: "Message Templates — Huntbro" },
      { property: "og:description", content: "Reusable cold email, LinkedIn, Instagram and Twitter/X templates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },{ title: "Message Templates — Huntbro" }, { name: "description", content: "Reusable cold email, LinkedIn, Instagram and Twitter/X templates." }] }),
  component: TemplatesPage,
});

type Template = {
  id: string;
  user_id: string;
  name: string;
  channel: string;
  purpose: string | null;
  subject: string | null;
  body: string;
  created_at: string;
};

const empty = (): Partial<Template> => ({
  name: "", channel: "Email", purpose: "Job application", subject: "", body: "",
});


function TemplatesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<Template> | null>(null);

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ["message_templates", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("message_templates").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as Template[];
    },
    enabled: !!user,
  });

  const save = useMutation({
    mutationFn: async (t: Partial<Template>) => {
      if (!user) throw new Error("No user");
      if (!t.body || !t.body.trim()) throw new Error("Message body is required");
      const fallbackName = () => {
        const firstLine = (t.body ?? "").trim().split("\n")[0].replace(/^subject:\s*/i, "").slice(0, 40).trim();
        return firstLine || `Untitled template · ${new Date().toLocaleDateString()}`;
      };
      const payload: any = {
        ...t,
        user_id: user.id,
        name: (t.name && t.name.trim()) ? t.name.trim() : fallbackName(),
      };
      delete payload.created_at;
      if (t.id) {
        const { error } = await supabase.from("message_templates").update(payload).eq("id", t.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("message_templates").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["message_templates"] }); setOpen(false); setEditing(null); toast.success("Saved"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeTemplate = (t: { id: string; name?: string | null }) =>
    undoableDelete({
      qc,
      queryKeys: [["message_templates", user?.id]],
      id: t.id,
      label: "Template",
      description: t.name ?? undefined,
      commit: async () => {
        const { error } = await supabase.from("message_templates").delete().eq("id", t.id);
        if (error) throw error;
      },
    });

  const openNew = () => { setEditing(empty()); setOpen(true); };
  const openEdit = (t: Template) => { setEditing(t); setOpen(true); };
  const copy = async (t: { subject: string | null; body: string }) => {
    const text = (t.subject ? `Subject: ${t.subject}\n\n` : "") + t.body;
    await navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };
  const useBuiltIn = (t: (typeof BUILT_IN_TEMPLATES)[number]) => {
    setEditing({ name: t.name, channel: t.channel, purpose: t.purpose, subject: t.subject ?? "", body: t.body });
    setOpen(true);
  };

  const [channelFilter, setChannelFilter] = useState<string>("all");
  const [query, setQuery] = useState("");

  const matches = (name: string, body: string) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return name.toLowerCase().includes(q) || body.toLowerCase().includes(q);
  };

  const filteredBuiltIns = useMemo(
    () => BUILT_IN_TEMPLATES.filter(
      (t) => (channelFilter === "all" || t.channel === channelFilter) && matches(t.name, t.body),
    ),
    [channelFilter, query],
  );
  const filteredUser = useMemo(
    () => templates.filter(
      (t) => (channelFilter === "all" || t.channel === channelFilter) && matches(t.name, t.body),
    ),
    [templates, channelFilter, query],
  );

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <OutreachTabs />

      {/* Header */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight md:text-3xl">
            <MessageSquareText className="h-6 w-6 shrink-0 text-primary" /> Outreach message templates
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Placeholders: <code className="rounded bg-muted px-1 py-0.5 text-xs">{"{name}"}</code>{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">{"{company}"}</code>{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">{"{role}"}</code>
          </p>
        </div>
        <Button onClick={openNew} className="shrink-0"><PlusCircle className="mr-1.5 h-4 w-4" /> New</Button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates…"
            className="pl-9"
          />
        </div>
        <Select value={channelFilter} onValueChange={setChannelFilter}>
          <SelectTrigger className="w-full sm:w-[200px]"><SelectValue placeholder="All channels" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All channels</SelectItem>
            {CHANNELS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="library" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-grid">
          <TabsTrigger value="library" className="gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> Library
            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px]">{filteredBuiltIns.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="mine" className="gap-1.5">
            Yours
            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px]">{filteredUser.length}</Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="library" className="mt-0">
          {filteredBuiltIns.length === 0 ? (
            <Empty text="No templates match your filters." />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filteredBuiltIns.map((t) => <TemplateCard key={t.id} t={t} variant="library" onCopy={() => copy(t)} onUse={() => useBuiltIn(t)} />)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="mine" className="mt-0">
          {isLoading ? (
            <CardListSkeleton count={4} columns={2} />
          ) : filteredUser.length === 0 ? (
            templates.length === 0 ? (
              <EmptyState
                icon={MessageSquareText}
                title="You haven't saved any templates"
                description="Templates let you fire off a cold mail or LinkedIn DM in seconds. Start from the Library or write your own."
                actionLabel="New template"
                onAction={openNew}
              />
            ) : (
              <Empty text="No templates match your filters." />
            )
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filteredUser.map((t) => (
                <TemplateCard
                  key={t.id}
                  t={t}
                  variant="user"
                  onCopy={() => copy(t)}
                  onEdit={() => openEdit(t)}
                  onDelete={() => removeTemplate(t)}
                />
              ))}
            </div>

          )}
        </TabsContent>
      </Tabs>



      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing?.id ? "Edit template" : "New template"}</DialogTitle></DialogHeader>
          {editing && (
            <form onSubmit={(e) => { e.preventDefault(); save.mutate(editing); }} className="space-y-3">
              <div className="grid gap-3 md:grid-cols-2">
                <F label="Template name" hint="Optional — a label like 'Cold email to HM' or 'Referral ask'. Skip and we'll use the first line.">
                  <Input value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Cold email to HM (optional)" />
                </F>
                <F label="Channel">
                  <Select value={editing.channel || "Email"} onValueChange={(v) => setEditing({ ...editing, channel: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{CHANNELS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                  </Select>
                </F>
                <F label="Purpose">
                  <Select value={editing.purpose || "Job application"} onValueChange={(v) => setEditing({ ...editing, purpose: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{PURPOSES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                  </Select>
                </F>
              </div>
              <F label="Subject" hint="Optional — only needed for email.">
                <Input value={editing.subject ?? ""} onChange={(e) => setEditing({ ...editing, subject: e.target.value })} placeholder="e.g. Interested in {role} at {company}" />
              </F>
              <F label="Message *">
                <Textarea
                  required
                  rows={10}
                  value={editing.body ?? ""}
                  onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                  placeholder={"Hi {name},\n\nI saw {company} is hiring for {role} and wanted to reach out..."}
                />
              </F>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function F({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label>{label}</Label>{children}{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>;
}
function Empty({ text }: { text: string }) {
  return <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">{text}</div>;
}

type CardT = { id: string; name: string; channel: string; purpose: string | null; subject: string | null; body: string };
function TemplateCard({
  t,
  variant,
  onCopy,
  onUse,
  onEdit,
  onDelete,
}: {
  t: CardT;
  variant: "library" | "user";
  onCopy: () => void;
  onUse?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const Icon = channelIcon(t.channel);
  return (
    <div className="group flex flex-col rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-sm">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="truncate font-medium leading-tight">{t.name}</div>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <Badge variant="outline" className="h-5 px-1.5 text-[10px] font-normal">{t.channel}</Badge>
            {t.purpose && <Badge variant="secondary" className="h-5 px-1.5 text-[10px] font-normal">{t.purpose}</Badge>}
          </div>
        </div>
        <div className="flex shrink-0 gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onCopy} title="Copy"><Copy className="h-3.5 w-3.5" /></Button>
          {variant === "library" && onUse && (
            <Button variant="outline" size="sm" className="h-8" onClick={onUse}>Use</Button>
          )}
          {variant === "user" && (
            <>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEdit} title="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={onDelete} title="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
            </>
          )}
        </div>
      </div>

      {t.subject && (
        <div className="mt-3 truncate text-xs">
          <span className="text-muted-foreground">Subject:</span> <span className="font-medium">{t.subject}</span>
        </div>
      )}
      <pre className={`mt-2 whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-xs leading-relaxed text-foreground/80 ${expanded ? "" : "line-clamp-4"}`}>
        {t.body}
      </pre>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="mt-2 self-start text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        {expanded ? "Show less" : "Show more"}
      </button>
    </div>
  );
}

