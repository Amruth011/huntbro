import { createFileRoute } from "@tanstack/react-router";
import { CardListSkeleton } from "@/components/Skeletons";
import { OutreachTabs } from "@/components/OutreachTabs";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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

const channelIcon = (c: string) => {
  if (c.includes("LinkedIn")) return Linkedin;
  if (c === "Instagram") return Instagram;
  if (c.includes("Twitter")) return Twitter;
  if (c === "WhatsApp") return MessageCircle;
  if (c.includes("Gmail") || c === "Email") return Mail;
  return Send;
};

export const Route = createFileRoute("/_app/templates")({
  head: () => ({ meta: [{ title: "Message Templates — Huntbro" }, { name: "description", content: "Reusable cold email, LinkedIn, Instagram and Twitter/X templates." }] }),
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

  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("message_templates").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["message_templates"] }); toast.success("Deleted"); },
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
  const filteredBuiltIns = useMemo(
    () => (channelFilter === "all" ? BUILT_IN_TEMPLATES : BUILT_IN_TEMPLATES.filter((t) => t.channel === channelFilter)),
    [channelFilter],
  );

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <OutreachTabs />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight md:text-3xl">
            <MessageSquareText className="h-6 w-6 text-primary" /> Message Templates
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Reusable cold emails, LinkedIn / Instagram / Twitter DMs, referral asks. Use <code className="rounded bg-muted px-1 py-0.5 text-xs">{"{company}"}</code>, <code className="rounded bg-muted px-1 py-0.5 text-xs">{"{name}"}</code>, <code className="rounded bg-muted px-1 py-0.5 text-xs">{"{role}"}</code> as placeholders.
          </p>
        </div>
        <Button onClick={openNew}><PlusCircle className="mr-1.5 h-4 w-4" /> New template</Button>
      </div>

      {/* Built-in library */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            <Sparkles className="h-4 w-4" /> Built-in library · {BUILT_IN_TEMPLATES.length} templates
          </h2>
          <Select value={channelFilter} onValueChange={setChannelFilter}>
            <SelectTrigger className="h-8 w-[180px] text-xs"><SelectValue placeholder="All channels" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All channels</SelectItem>
              {CHANNELS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {filteredBuiltIns.map((t) => (
            <div key={t.id} className="rounded-xl border border-dashed border-border bg-muted/20 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold">{t.name}</div>
                  <div className="text-xs text-muted-foreground">{t.channel}{t.purpose ? ` · ${t.purpose}` : ""}</div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => copy(t)} title="Copy"><Copy className="h-3.5 w-3.5" /></Button>
                  <Button variant="outline" size="sm" className="h-8" onClick={() => useBuiltIn(t)} title="Save your own copy">Use</Button>
                </div>
              </div>
              {t.subject && <div className="mt-3 text-sm"><span className="text-muted-foreground">Subject:</span> {t.subject}</div>}
              <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-md bg-background/60 p-3 text-xs text-foreground/90">{t.body}</pre>
            </div>
          ))}
        </div>
      </section>

      {/* User templates */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Your templates</h2>
        {isLoading ? (
          <CardListSkeleton count={4} columns={2} />
        ) : templates.length === 0 ? (
          <Empty text="No templates yet. Use one from the library above or create your own." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {templates.map((t) => (
              <div key={t.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold">{t.name}</div>
                    <div className="text-xs text-muted-foreground">{t.channel}{t.purpose ? ` · ${t.purpose}` : ""}</div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => copy(t)} title="Copy"><Copy className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(t)} title="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { if (confirm("Delete template?")) del.mutate(t.id); }} title="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
                {t.subject && <div className="mt-3 text-sm"><span className="text-muted-foreground">Subject:</span> {t.subject}</div>}
                <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-xs text-foreground/90">{t.body}</pre>
              </div>
            ))}
          </div>
        )}
      </section>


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
