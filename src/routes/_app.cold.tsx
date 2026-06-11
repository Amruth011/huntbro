import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Send, PlusCircle, Pencil, Trash2, Mail, Linkedin, MessageSquare } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";

export const Route = createFileRoute("/_app/cold")({
  head: () => ({
    meta: [
      { title: "Cold Outreach — Huntbro" },
      { name: "description", content: "Log cold emails and LinkedIn messages." },
    ],
  }),
  component: ColdPage,
});

type Log = {
  id: string;
  user_id: string;
  target_id: string | null;
  company: string;
  recipient_name: string | null;
  recipient_title: string | null;
  channel: string;
  subject: string | null;
  message: string | null;
  purpose: string | null;
  status: string;
  sent_at: string;
  reply_at: string | null;
  notes: string | null;
  created_at: string;
};

type Template = {
  id: string;
  name: string;
  channel: string;
  purpose?: string | null;
  subject: string | null;
  body: string;
  builtIn?: boolean;
};
type Target = {
  id: string;
  company: string;
  contact_name: string | null;
  contact_title: string | null;
  email: string | null;
  linkedin_url: string | null;
  target_role: string | null;
};

const CHANNELS = ["Email", "LinkedIn", "Cold Gmail", "Twitter/X", "Other"];
const PURPOSES = [
  "Job application",
  "Referral request",
  "Networking",
  "Hiring inquiry",
  "Follow-up",
  "Other",
];
const STATUSES = ["Sent", "Replied", "Interview", "No reply", "Bounced"];
const BUILT_IN_TEMPLATES: Template[] = [
  {
    id: "builtin-email-hiring-manager",
    name: "Email to hiring manager",
    channel: "Email",
    purpose: "Hiring inquiry",
    subject: "Interested in {role} at {company}",
    body: "Hi {name},\n\nI noticed {company} is doing interesting work and I wanted to reach out about {role} opportunities. I have relevant experience and would be grateful if you could point me to the right person or process.\n\nThank you,\n{sender}",
    builtIn: true,
  },
  {
    id: "builtin-linkedin-connection",
    name: "LinkedIn connection request",
    channel: "LinkedIn",
    purpose: "Networking",
    subject: null,
    body: "Hi {name}, I’m exploring {role} opportunities and admire the work at {company}. Would love to connect and learn if there’s a relevant opening or team I should reach out to.",
    builtIn: true,
  },
  {
    id: "builtin-referral-request",
    name: "Referral request",
    channel: "Cold Gmail",
    purpose: "Referral request",
    subject: "Referral request for {role} at {company}",
    body: "Hi {name},\n\nI’m applying for {role} at {company}. If you feel comfortable, would you be open to referring me or sharing any advice about the team? I can send my resume and a short summary.\n\nThanks for considering it,\n{sender}",
    builtIn: true,
  },
  {
    id: "builtin-follow-up",
    name: "Follow-up after no reply",
    channel: "Email",
    purpose: "Follow-up",
    subject: "Following up — {role} at {company}",
    body: "Hi {name},\n\nJust following up on my previous note about {role} opportunities at {company}. I know you’re busy, so even a quick direction to the right hiring contact would help.\n\nThank you,\n{sender}",
    builtIn: true,
  },
];

const empty = (): Partial<Log> => ({
  company: "",
  recipient_name: "",
  recipient_title: "",
  channel: "Email",
  subject: "",
  message: "",
  purpose: "Job application",
  status: "Sent",
  sent_at: new Date().toISOString().slice(0, 10),
  notes: "",
  target_id: null,
});

function fill(text: string, vars: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`);
}

function ColdPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<Log> | null>(null);
  const [channelFilter, setChannelFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["outreach_log", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("outreach_log")
        .select("*")
        .order("sent_at", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Log[];
    },
    enabled: !!user,
  });

  const { data: templates = [] } = useQuery({
    queryKey: ["message_templates", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_templates")
        .select("id,name,channel,purpose,subject,body")
        .order("name");
      if (error) throw error;
      return data as Template[];
    },
    enabled: !!user,
  });
  const allTemplates = useMemo(() => [...BUILT_IN_TEMPLATES, ...templates], [templates]);

  const { data: targets = [] } = useQuery({
    queryKey: ["outreach_targets_min", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("outreach_targets")
        .select("id,company,contact_name,contact_title,email,linkedin_url,target_role")
        .order("company");
      if (error) throw error;
      return data as Target[];
    },
    enabled: !!user,
  });

  const save = useMutation({
    mutationFn: async (l: Partial<Log>) => {
      if (!user) throw new Error("No user");
      const payload = {
        target_id: l.target_id ?? null,
        company: l.company ?? "",
        recipient_name: l.recipient_name ?? null,
        recipient_title: l.recipient_title ?? null,
        channel: l.channel ?? "Email",
        subject: l.subject ?? null,
        message: l.message ?? null,
        purpose: l.purpose ?? null,
        status: l.status ?? "Sent",
        sent_at: l.sent_at ?? new Date().toISOString().slice(0, 10),
        reply_at: l.reply_at ?? null,
        notes: l.notes ?? null,
        user_id: user.id,
      };
      if (l.id) {
        const { error } = await supabase.from("outreach_log").update(payload).eq("id", l.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("outreach_log").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["outreach_log"] });
      setOpen(false);
      setEditing(null);
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("outreach_log").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["outreach_log"] });
      toast.success("Deleted");
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const patch: Partial<Pick<Log, "status" | "reply_at">> = { status };
      if (status === "Replied" || status === "Interview")
        patch.reply_at = new Date().toISOString().slice(0, 10);
      const { error } = await supabase.from("outreach_log").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["outreach_log"] }),
  });

  const filtered = useMemo(
    () =>
      logs.filter(
        (l) =>
          (channelFilter === "all" || l.channel === channelFilter) &&
          (statusFilter === "all" || l.status === statusFilter),
      ),
    [logs, channelFilter, statusFilter],
  );

  const stats = useMemo(() => {
    const total = logs.length;
    const replied = logs.filter((l) => l.status === "Replied" || l.status === "Interview").length;
    const interviews = logs.filter((l) => l.status === "Interview").length;
    const rate = total ? Math.round((replied / total) * 100) : 0;
    return { total, replied, interviews, rate };
  }, [logs]);

  const openNew = () => {
    setEditing(empty());
    setOpen(true);
  };
  const openEdit = (l: Log) => {
    setEditing(l);
    setOpen(true);
  };

  const applyTemplate = (templateId: string) => {
    if (!editing) return;
    const t = allTemplates.find((x) => x.id === templateId);
    if (!t) return;
    const vars = {
      company: editing.company || "{company}",
      name: editing.recipient_name || "{name}",
      role: editing.recipient_title || "{role}",
      sender: "{your_name}",
    };
    setEditing({
      ...editing,
      channel: t.channel,
      purpose: t.purpose || editing.purpose,
      subject: t.subject ? fill(t.subject, vars) : editing.subject,
      message: fill(t.body, vars),
    });
  };

  const applyTarget = (targetId: string) => {
    if (!editing) return;
    const t = targets.find((x) => x.id === targetId);
    if (!t) return;
    setEditing({
      ...editing,
      target_id: t.id,
      company: t.company,
      recipient_name: t.contact_name ?? editing.recipient_name,
      recipient_title: t.contact_title ?? t.target_role ?? editing.recipient_title,
    });
  };

  const channelIcon = (c: string) =>
    c === "LinkedIn" ? (
      <Linkedin className="h-3.5 w-3.5" />
    ) : c === "Email" || c === "Cold Gmail" ? (
      <Mail className="h-3.5 w-3.5" />
    ) : (
      <MessageSquare className="h-3.5 w-3.5" />
    );

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight md:text-3xl">
            <Send className="h-6 w-6 text-primary" /> Cold Outreach
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Log every cold email, LinkedIn DM, and hiring message you send.
          </p>
        </div>
        <Button onClick={openNew}>
          <PlusCircle className="mr-1.5 h-4 w-4" /> Log message
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Sent" value={stats.total} />
        <Stat label="Replies" value={stats.replied} />
        <Stat label="Interviews" value={stats.interviews} />
        <Stat label="Reply rate" value={`${stats.rate}%`} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select value={channelFilter} onValueChange={setChannelFilter}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All channels</SelectItem>
            {CHANNELS.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Empty text="Loading…" />
      ) : filtered.length === 0 ? (
        <Empty text="No cold messages logged yet." />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full">
            <thead className="bg-card text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Sent</th>
                <th className="px-4 py-3 text-left font-medium">Channel</th>
                <th className="px-4 py-3 text-left font-medium">Company / Recipient</th>
                <th className="px-4 py-3 text-left font-medium">Subject / Purpose</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id} className="border-t border-border hover:bg-card/50">
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {format(parseISO(l.sent_at), "MMM d, yyyy")}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span className="inline-flex items-center gap-1.5">
                      {channelIcon(l.channel)} {l.channel}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{l.company}</div>
                    {l.recipient_name && (
                      <div className="text-xs text-muted-foreground">
                        {l.recipient_name}
                        {l.recipient_title ? ` · ${l.recipient_title}` : ""}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <div className="line-clamp-1">
                      {l.subject || (
                        <span className="text-muted-foreground italic">No subject</span>
                      )}
                    </div>
                    {l.purpose && <div className="text-xs text-muted-foreground">{l.purpose}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <Select
                      value={l.status}
                      onValueChange={(v) => updateStatus.mutate({ id: l.id, status: v })}
                    >
                      <SelectTrigger className="h-7 w-[130px] text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="outline" size="sm" onClick={() => openEdit(l)}>
                        <Pencil className="mr-1 h-3 w-3" /> Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => {
                          if (confirm("Delete this entry?")) del.mutate(l.id);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) setEditing(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit cold message" : "Log cold message"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(editing);
              }}
              className="space-y-3"
            >
              <div className="grid gap-3 md:grid-cols-2">
                {targets.length > 0 && (
                  <F label="Pre-fill from target">
                    <Select
                      value={editing.target_id ?? "_none"}
                      onValueChange={(v) => v !== "_none" && applyTarget(v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Pick a saved target" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_none">—</SelectItem>
                        {targets.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.company}
                            {t.contact_name ? ` — ${t.contact_name}` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </F>
                )}
                <F label="Pick or generate from template">
                  <Select onValueChange={applyTemplate}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose built-in or saved template" />
                    </SelectTrigger>
                    <SelectContent>
                      {allTemplates.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name} ({t.channel}
                          {t.builtIn ? " · built-in" : ""})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </F>
                <F label="Company *">
                  <Input
                    required
                    value={editing.company ?? ""}
                    onChange={(e) => setEditing({ ...editing, company: e.target.value })}
                  />
                </F>
                <F label="Recipient name">
                  <Input
                    value={editing.recipient_name ?? ""}
                    onChange={(e) => setEditing({ ...editing, recipient_name: e.target.value })}
                  />
                </F>
                <F label="Recipient title">
                  <Input
                    value={editing.recipient_title ?? ""}
                    onChange={(e) => setEditing({ ...editing, recipient_title: e.target.value })}
                  />
                </F>
                <F label="Channel">
                  <Select
                    value={editing.channel || "Email"}
                    onValueChange={(v) => setEditing({ ...editing, channel: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CHANNELS.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </F>
                <F label="Purpose">
                  <Select
                    value={editing.purpose || "Job application"}
                    onValueChange={(v) => setEditing({ ...editing, purpose: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PURPOSES.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </F>
                <F label="Status">
                  <Select
                    value={editing.status || "Sent"}
                    onValueChange={(v) => setEditing({ ...editing, status: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </F>
                <F label="Sent date">
                  <Input
                    type="date"
                    required
                    value={editing.sent_at ?? ""}
                    onChange={(e) => setEditing({ ...editing, sent_at: e.target.value })}
                  />
                </F>
              </div>
              <F label="Subject">
                <Input
                  value={editing.subject ?? ""}
                  onChange={(e) => setEditing({ ...editing, subject: e.target.value })}
                />
              </F>
              <F label="Message">
                <Textarea
                  rows={6}
                  value={editing.message ?? ""}
                  onChange={(e) => setEditing({ ...editing, message: e.target.value })}
                />
              </F>
              <F label="Notes">
                <Textarea
                  rows={2}
                  value={editing.notes ?? ""}
                  onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                />
              </F>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {save.isPending ? "Saving…" : "Save"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}
function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}
