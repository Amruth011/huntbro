import { RouteError, RouteNotFound } from "@/components/RouteError";
import { ErrorState } from "@/components/ErrorState";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { JobOutreach } from "@/components/JobOutreach";
import type { Job } from "@/lib/jobs-shared";
import { CardListSkeleton } from "@/components/Skeletons";
import { OutreachTabs } from "@/components/OutreachTabs";
import { BUILT_IN_TEMPLATES, CHANNELS, PURPOSES } from "@/lib/built-in-templates";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/local-db";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Building2,
  PlusCircle,
  Mail,
  Linkedin,
  Globe,
  Pencil,
  Trash2,
  BriefcaseBusiness,
  Send,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  CalendarDays,
  CheckCircle2,
  CircleDashed,
  SlidersHorizontal,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { undoableDelete } from "@/lib/undo";
import { EmptyState } from "@/components/EmptyState";

export const Route = createFileRoute("/_app/outreach")({
  validateSearch: (search: Record<string, unknown>): { job?: string } => typeof search["job"] === "string" && search["job"].trim() ? { job: search["job"] } : {},
  errorComponent: ({ error }) => <RouteError error={error} title="Outreach failed to load" />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({
    meta: [
      { property: "og:title", content: "Outreach — Huntbro" },
      { property: "og:description", content: "Companies and people to reach out to." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Outreach — Huntbro" },
      { name: "description", content: "Companies and people to reach out to." },
    ],
  }),
  component: OutreachPage,
});

type Target = {
  id: string;
  user_id: string;
  company: string;
  contact_name: string | null;
  contact_title: string | null;
  contact_role: string | null;
  email: string | null;
  linkedin_url: string | null;
  website: string | null;
  job_portal_url: string | null;
  location: string | null;
  company_type: string | null;
  target_role: string | null;
  priority: string;
  status: string;
  notes: string | null;
  contacted_at: string | null;
  created_at: string;
};

type Mail = {
  id: string;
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
};

type Template = {
  id: string;
  name: string;
  channel: string;
  purpose: string | null;
  subject: string | null;
  body: string;
  builtIn?: boolean;
};

const ROLES = [
  "CEO",
  "CTO",
  "Hiring Manager",
  "Recruiter",
  "HR",
  "Engineering Manager",
  "Founder",
  "Director",
  "Team Lead",
  "Other",
];
const COMPANY_TYPES = [
  "Startup",
  "Product company",
  "Service company",
  "Agency",
  "Enterprise",
  "Remote-first",
  "Other",
];
const PRIORITIES = ["High", "Medium", "Low"];
const STATUSES = ["To Contact", "Contacted", "Replied", "Interviewing", "Closed", "No Response"];
const MAIL_STATUSES = ["Sent", "Replied", "Interview", "No reply", "Bounced"];
// Statuses that mean "I already reached out to them"
const CONTACTED_STATUSES = ["Contacted", "Replied", "Interviewing", "Closed", "No Response"];
// Outcome after contact
const RESULT_STATUSES = ["Awaiting reply", "Replied", "Interviewing", "No Response", "Closed"];
const today = () => new Date().toISOString().slice(0, 10);



const empty = (): Partial<Target> => ({
  company: "",
  contact_name: "",
  contact_title: "",
  contact_role: "",
  email: "",
  linkedin_url: "",
  website: "",
  job_portal_url: "",
  location: "",
  company_type: "",
  target_role: "",
  priority: "Medium",
  status: "To Contact",
  contacted_at: null,
  notes: "",
});

const emptyMail = (t: Target): Partial<Mail> => ({
  target_id: t.id,
  company: t.company,
  recipient_name: t.contact_name,
  recipient_title: t.contact_title ?? t.target_role,
  channel: "Email",
  subject: "",
  message: "",
  purpose: "Hiring inquiry",
  status: "Sent",
  sent_at: new Date().toISOString().slice(0, 10),
  notes: "",
});

function fill(text: string, vars: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`);
}

function OutreachPage() {
  const { user } = useAuth();
  const { job: sourceJobId } = Route.useSearch();
  const navigate = useNavigate();
  const closeJobDraft = () => { void navigate({ to: "/outreach", search: {}, replace: true }); };
  const sourceJob = useQuery({
    queryKey: ["outreach-job", user?.id, sourceJobId],
    enabled: !!user && !!sourceJobId,
    queryFn: async () => {
      if (!user || !sourceJobId) throw new Error("No application selected");
      const { data, error } = await supabase.from("jobs").select("*").eq("id", sourceJobId).eq("user_id", user.id).single();
      if (error) throw error;
      return data as Job;
    },
  });
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [contactedFilter, setContactedFilter] = useState("all");
  const [resultFilter, setResultFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("created_desc");
  const [editing, setEditing] = useState<Partial<Target> | null>(null);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [mailEditing, setMailEditing] = useState<{ target: Target; mail: Partial<Mail> } | null>(
    null,
  );

  const { data: targets = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["outreach_targets", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("outreach_targets")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Target[];
    },
    enabled: !!user,
  });

  const { data: mails = [] } = useQuery({
    queryKey: ["outreach_log", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("outreach_log")
        .select("*")
        .order("sent_at", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Mail[];
    },
    enabled: !!user,
  });

  const { data: userTemplates = [] } = useQuery({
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
  const allTemplates = useMemo(
    () => [...BUILT_IN_TEMPLATES, ...userTemplates],
    [userTemplates],
  );

  const mailsByTarget = useMemo(() => {
    const m = new Map<string, Mail[]>();
    for (const x of mails) {
      if (!x.target_id) continue;
      const arr = m.get(x.target_id) ?? [];
      arr.push(x);
      m.set(x.target_id, arr);
    }
    return m;
  }, [mails]);

  const save = useMutation({
    mutationFn: async (t: Partial<Target>) => {
      if (!user) throw new Error("No user");
      const payload = {
        company: t.company ?? "",
        contact_name: t.contact_name ?? null,
        contact_title: t.contact_title ?? null,
        contact_role: t.contact_role ?? null,
        email: t.email ?? null,
        linkedin_url: t.linkedin_url ?? null,
        website: t.website ?? null,
        job_portal_url: t.job_portal_url ?? null,
        location: t.location ?? null,
        company_type: t.company_type ?? null,
        target_role: t.target_role ?? null,
        priority: t.priority ?? "Medium",
        status: t.status ?? "To Contact",
        contacted_at: t.contacted_at || null,
        notes: t.notes ?? null,
        user_id: user.id,
      };
      if (t.id) {
        const { error } = await supabase.from("outreach_targets").update(payload).eq("id", t.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("outreach_targets").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["outreach_targets"] });
      setOpen(false);
      setEditing(null);
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeTarget = (t: { id: string; company?: string | null }) =>
    undoableDelete({
      qc,
      queryKeys: [["outreach_targets", user?.id]],
      id: t.id,
      label: "Target",
      description: t.company ?? undefined,
      commit: async () => {
        const { error } = await supabase.from("outreach_targets").delete().eq("id", t.id);
        if (error) throw error;
      },
    });

  const updateStatus = useMutation({
    mutationFn: async ({
      id,
      status,
      contactedAt,
    }: {
      id: string;
      status: string;
      contactedAt?: string | null;
    }) => {
      const patch: { status: string; contacted_at?: string | null } = { status };
      if (contactedAt !== undefined) patch.contacted_at = contactedAt;
      const { error } = await supabase.from("outreach_targets").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["outreach_targets"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const setContactedDate = useMutation({
    mutationFn: async ({ id, date, status }: { id: string; date: string | null; status?: string }) => {
      const patch: { contacted_at: string | null; status?: string } = { contacted_at: date };
      if (status) patch.status = status;
      const { error } = await supabase.from("outreach_targets").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["outreach_targets"] }),
    onError: (e: Error) => toast.error(e.message),
  });




  const saveMail = useMutation({
    mutationFn: async (m: Partial<Mail>) => {
      if (!user) throw new Error("No user");
      const payload = {
        target_id: m.target_id ?? null,
        company: m.company ?? "",
        recipient_name: m.recipient_name ?? null,
        recipient_title: m.recipient_title ?? null,
        channel: m.channel ?? "Email",
        subject: m.subject ?? null,
        message: m.message ?? null,
        purpose: m.purpose ?? null,
        status: m.status ?? "Sent",
        sent_at: m.sent_at ?? new Date().toISOString().slice(0, 10),
        reply_at: m.reply_at ?? null,
        notes: m.notes ?? null,
        user_id: user.id,
      };
      if (m.id) {
        const { error } = await supabase.from("outreach_log").update(payload).eq("id", m.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("outreach_log").insert(payload);
        if (error) throw error;
      }
      // Logging a mail means the target has been contacted — stamp the date.
      if (payload.target_id) {
        await supabase
          .from("outreach_targets")
          .update({ contacted_at: payload.sent_at, status: "Contacted" })
          .eq("id", payload.target_id)
          .eq("status", "To Contact");
        await supabase
          .from("outreach_targets")
          .update({ contacted_at: payload.sent_at })
          .eq("id", payload.target_id)
          .is("contacted_at", null);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["outreach_log"] });
      qc.invalidateQueries({ queryKey: ["outreach_targets"] });
      setMailEditing(null);
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeMail = (id: string) =>
    undoableDelete({
      qc,
      queryKeys: [["outreach_log", user?.id]],
      id,
      label: "Message",
      commit: async () => {
        const { error } = await supabase.from("outreach_log").delete().eq("id", id);
        if (error) throw error;
      },
    });

  const updateMailStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const patch: Partial<Pick<Mail, "status" | "reply_at">> = { status };
      if (status === "Replied" || status === "Interview")
        patch.reply_at = new Date().toISOString().slice(0, 10);
      const { error } = await supabase.from("outreach_log").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["outreach_log"] }),
  });

  const isContacted = (t: Target) => !!t.contacted_at || CONTACTED_STATUSES.includes(t.status);

  const filtered = useMemo(() => {
    const list = targets.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (contactedFilter === "contacted" && !isContacted(t)) return false;
      if (contactedFilter === "not" && isContacted(t)) return false;
      if (resultFilter !== "all" && t.status !== resultFilter) return false;
      if (dateFrom && (!t.contacted_at || t.contacted_at < dateFrom)) return false;
      if (dateTo && (!t.contacted_at || t.contacted_at > dateTo)) return false;
      if (search) {
        const s = search.toLowerCase();
        return [t.company, t.contact_name, t.target_role, t.location, t.company_type].some(
          (value) => (value ?? "").toLowerCase().includes(s),
        );
      }
      return true;
    });

    const cmpDate = (a: string | null, b: string | null, dir: number) => {
      if (!a && !b) return 0;
      if (!a) return 1;
      if (!b) return -1;
      return a < b ? dir : a > b ? -dir : 0;
    };

    const sorted = [...list];
    switch (sortBy) {
      case "contacted_desc":
        sorted.sort((a, b) => cmpDate(a.contacted_at, b.contacted_at, 1));
        break;
      case "contacted_asc":
        sorted.sort((a, b) => cmpDate(a.contacted_at, b.contacted_at, -1));
        break;
      case "company":
        sorted.sort((a, b) => a.company.localeCompare(b.company));
        break;
      case "status":
        sorted.sort((a, b) => a.status.localeCompare(b.status));
        break;
      case "created_asc":
        sorted.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
        break;
      default:
        sorted.sort((a, b) => (a.created_at > b.created_at ? -1 : 1));
    }
    return sorted;
  }, [targets, search, statusFilter, contactedFilter, resultFilter, dateFrom, dateTo, sortBy]);

  const filtersActive =
    statusFilter !== "all" ||
    contactedFilter !== "all" ||
    resultFilter !== "all" ||
    !!dateFrom ||
    !!dateTo ||
    sortBy !== "created_desc";

  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) +
    (contactedFilter !== "all" ? 1 : 0) +
    (resultFilter !== "all" ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0);

  const clearFilters = () => {
    setStatusFilter("all");
    setContactedFilter("all");
    setResultFilter("all");
    setDateFrom("");
    setDateTo("");
    setSortBy("created_desc");
  };

  const openNew = () => {
    setEditing(empty());
    setOpen(true);
  };
  const openEdit = (t: Target) => {
    setEditing(t);
    setOpen(true);
  };
  const openCompose = (t: Target) => {
    setMailEditing({ target: t, mail: emptyMail(t) });
  };
  const openEditMail = (t: Target, m: Mail) => {
    setMailEditing({ target: t, mail: m });
  };

  const applyTemplate = (templateId: string) => {
    if (!mailEditing) return;
    const tpl = allTemplates.find((x) => x.id === templateId);
    if (!tpl) return;
    const t = mailEditing.target;
    const vars = {
      company: t.company,
      name: t.contact_name || "{name}",
      role: t.target_role || t.contact_title || "{role}",
      sender: "{your_name}",
    };
    setMailEditing({
      ...mailEditing,
      mail: {
        ...mailEditing.mail,
        channel: tpl.channel,
        purpose: tpl.purpose || mailEditing.mail.purpose,
        subject: tpl.subject ? fill(tpl.subject, vars) : mailEditing.mail.subject,
        message: fill(tpl.body, vars),
      },
    });
  };

  const channelIcon = (c: string) =>
    c === "LinkedIn" ? (
      <Linkedin className="h-3 w-3" />
    ) : c === "Email" || c === "Cold Gmail" ? (
      <Mail className="h-3 w-3" />
    ) : (
      <MessageSquare className="h-3 w-3" />
    );

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <OutreachTabs />
      {sourceJobId && sourceJob.isPending && <p role="status" className="text-sm text-muted-foreground">Loading application for outreach…</p>}
      {sourceJobId && sourceJob.isError && <div role="alert" className="flex flex-wrap items-center gap-3 border p-4"><p>Couldn't load this application.</p><Button variant="outline" onClick={() => { void sourceJob.refetch(); }}>Try again</Button><Button variant="ghost" onClick={closeJobDraft}>Dismiss</Button></div>}
      {sourceJobId && sourceJob.data && <JobOutreach key={sourceJobId} job={sourceJob.data} onClose={closeJobDraft} />}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight md:text-3xl">
            <Building2 className="h-6 w-6 text-primary" /> Contacts
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Companies, people, and the cold mails you’ve sent them — all in one place.{" "}
            <Link to="/templates" className="text-primary hover:underline">
              Manage templates
            </Link>
          </p>
        </div>
        <Button onClick={openNew}>
          <PlusCircle className="mr-1.5 h-4 w-4" /> Add target
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Search company or person..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-9 w-full sm:max-w-xs"
        />

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-9">
              <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" />
              Filters
              {activeFilterCount > 0 && (
                <span className="ml-1.5 rounded-full bg-primary px-1.5 text-[10px] font-medium text-primary-foreground">
                  {activeFilterCount}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72 space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9">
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

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Contacted</Label>
                <Select value={contactedFilter} onValueChange={setContactedFilter}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Any</SelectItem>
                    <SelectItem value="contacted">Contacted</SelectItem>
                    <SelectItem value="not">Not contacted</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Result</Label>
                <Select value={resultFilter} onValueChange={setResultFilter}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All results</SelectItem>
                    {RESULT_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Contacted between</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  aria-label="Contacted from"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="h-9 text-xs"
                />
                <Input
                  type="date"
                  aria-label="Contacted to"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {filtersActive && (
              <Button variant="ghost" size="sm" className="w-full" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </PopoverContent>
        </Popover>

        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="h-9 w-[170px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="created_desc">Newest saved</SelectItem>
            <SelectItem value="created_asc">Oldest saved</SelectItem>
            <SelectItem value="contacted_desc">Contacted (recent first)</SelectItem>
            <SelectItem value="contacted_asc">Contacted (oldest first)</SelectItem>
            <SelectItem value="company">Company A–Z</SelectItem>
            <SelectItem value="status">Status</SelectItem>
          </SelectContent>
        </Select>

        <span className="ml-auto text-xs text-muted-foreground">
          {filtered.length} of {targets.length}
        </span>
      </div>



      {isLoading ? (
        <CardListSkeleton count={4} columns={2} />
      ) : isError ? (
        <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />
      ) : filtered.length === 0 ? (
        targets.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No outreach targets yet"
            description="Add a company or a person you want to reach, then log every cold mail and DM against them so nothing gets forgotten."
            actionLabel="Add a target"
            onAction={openNew}
          />
        ) : (
          <EmptyState
            title="No targets match your filters"
            description="Try widening the contacted status, result or date range."
            actionLabel="Clear filters"
            onAction={clearFilters}
          />
        )
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((t) => {
            const tMails = mailsByTarget.get(t.id) ?? [];
            const isOpen = expanded[t.id] ?? false;
            const lastMailDate = tMails[0]?.sent_at ?? null;
            const contactedOn = t.contacted_at ?? lastMailDate;
            const hasContacted = CONTACTED_STATUSES.includes(t.status) || !!contactedOn;
            const result = t.status === "Contacted" ? "Awaiting reply" : t.status;
            return (
              <div
                key={t.id}
                className="group rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/30"
              >
                {/* Header */}
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted text-sm font-semibold text-foreground">
                      {(t.company || "?").trim().charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-semibold leading-tight">{t.company}</div>
                      <div className="mt-0.5 truncate text-xs text-muted-foreground">
                        {[
                          t.contact_name &&
                            `${t.contact_name}${t.contact_title ? ` · ${t.contact_title}` : ""}`,
                          t.target_role,
                          t.location,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "No contact details yet"}
                      </div>
                    </div>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium"
                    style={{
                      backgroundColor: `color-mix(in oklab, var(--priority-${(t.priority || "Medium").toLowerCase()}) 15%, transparent)`,
                      color: `var(--priority-${(t.priority || "Medium").toLowerCase()})`,
                    }}
                  >
                    {t.priority}
                  </span>
                </div>

                {/* Status row */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-muted-foreground">Status</span>
                  <div className="inline-flex overflow-hidden rounded-full border border-border bg-muted/40 p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateStatus.mutate({
                          id: t.id,
                          status: CONTACTED_STATUSES.includes(t.status) ? t.status : "Contacted",
                          contactedAt: contactedOn ?? today(),
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        hasContacted
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "text-muted-foreground hover:bg-background"
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" /> Contacted
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateStatus.mutate({ id: t.id, status: "To Contact", contactedAt: null })
                      }
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        !hasContacted
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:bg-background"
                      }`}
                    >
                      <CircleDashed className="h-3 w-3" /> Not yet
                    </button>
                  </div>


                  {hasContacted && (
                    <Select
                      value={RESULT_STATUSES.includes(result) ? result : "Awaiting reply"}
                      onValueChange={(v) =>
                        updateStatus.mutate({
                          id: t.id,
                          status: v === "Awaiting reply" ? "Contacted" : v,
                          contactedAt: contactedOn ?? today(),
                        })
                      }
                    >
                      <SelectTrigger className="h-7 w-[140px] rounded-full text-[11px]">
                        <SelectValue placeholder="Result" />
                      </SelectTrigger>
                      <SelectContent>
                        {RESULT_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}

                  {tMails.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-[11px] text-muted-foreground">
                      <Send className="h-3 w-3" /> {tMails.length}
                    </span>
                  )}
                </div>

                {/* Dates */}
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3 w-3" /> Saved{" "}
                    {format(parseISO(t.created_at), "MMM d, yyyy")}
                  </span>
                  {hasContacted ? (
                    <span className="inline-flex items-center gap-1">
                      Contacted
                      <Input
                        type="date"
                        value={contactedOn ?? ""}
                        onChange={(e) =>
                          setContactedDate.mutate({
                            id: t.id,
                            date: e.target.value || null,
                            status: e.target.value
                              ? CONTACTED_STATUSES.includes(t.status)
                                ? undefined
                                : "Contacted"
                              : "To Contact",
                          })
                        }
                        className="h-6 w-[122px] border-none bg-transparent px-1 text-[11px] shadow-none"
                        aria-label="Date contacted"
                      />
                    </span>
                  ) : (
                    <span>Not contacted yet</span>
                  )}
                </div>

                {t.notes && (
                  <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{t.notes}</p>
                )}

                {/* Footer: links + actions */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {t.email && (
                      <a
                        href={`mailto:${t.email}`}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
                      >
                        <Mail className="h-3.5 w-3.5" /> Email
                      </a>
                    )}
                    {t.linkedin_url && (
                      <a
                        href={t.linkedin_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
                      >
                        <Linkedin className="h-3.5 w-3.5" /> LinkedIn
                      </a>
                    )}
                    {t.website && (
                      <a
                        href={t.website}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
                      >
                        <Globe className="h-3.5 w-3.5" /> Website
                      </a>
                    )}
                    {t.job_portal_url && (
                      <a
                        href={t.job_portal_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
                      >
                        <BriefcaseBusiness className="h-3.5 w-3.5" /> Job post
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button variant="outline" size="sm" className="h-7 px-2 text-[11px]" asChild>
                      <Link to="/jobs/new" search={{ outreach: t.id }}>Track application</Link>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => setExpanded((p) => ({ ...p, [t.id]: !isOpen }))}
                    >
                      Cold mails ({tMails.length})
                      {isOpen ? (
                        <ChevronUp className="ml-1 h-3 w-3" />
                      ) : (
                        <ChevronDown className="ml-1 h-3 w-3" />
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => openEdit(t)}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px] text-muted-foreground hover:text-destructive"
                      onClick={() => removeTarget(t)}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  </div>
                </div>


                {isOpen && (
                  <div className="mt-3 space-y-2 rounded-xl border border-border/60 bg-background/40 p-3">
                    {tMails.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No mails logged for this target yet.
                      </p>
                    ) : (
                      tMails.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-lg border border-border/50 bg-card/60 p-2 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="inline-flex items-center gap-1.5 text-muted-foreground">
                                {channelIcon(m.channel)}
                                {m.channel}
                                <span>·</span>
                                {format(parseISO(m.sent_at), "MMM d")}
                              </div>
                              <div className="truncate font-medium text-foreground">
                                {m.subject || (
                                  <span className="italic text-muted-foreground">No subject</span>
                                )}
                              </div>
                            </div>
                            <Select
                              value={m.status}
                              onValueChange={(v) => updateMailStatus.mutate({ id: m.id, status: v })}
                            >
                              <SelectTrigger className="h-6 w-[110px] text-[11px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {MAIL_STATUSES.map((s) => (
                                  <SelectItem key={s} value={s}>
                                    {s}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="mt-1.5 flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2 text-[11px]"
                              onClick={() => openEditMail(t, m)}
                            >
                              <Pencil className="mr-1 h-3 w-3" /> Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              aria-label="Delete message"
                              onClick={() => removeMail(m.id)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => openCompose(t)}
                    >
                      <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Compose cold mail
                    </Button>
                  </div>
                )}
              </div>

            );
          })}
        </div>
      )}

      {/* Target edit dialog */}
      <Dialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) setEditing(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit target" : "Add target"}</DialogTitle>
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
                <F label="Company *">
                  <Input
                    required
                    value={editing.company ?? ""}
                    onChange={(e) => setEditing({ ...editing, company: e.target.value })}
                  />
                </F>
                <F label="Target role">
                  <Input
                    placeholder="e.g. Frontend Developer"
                    value={editing.target_role ?? ""}
                    onChange={(e) => setEditing({ ...editing, target_role: e.target.value })}
                  />
                </F>
                <F label="Location">
                  <Input
                    placeholder="City, country, remote"
                    value={editing.location ?? ""}
                    onChange={(e) => setEditing({ ...editing, location: e.target.value })}
                  />
                </F>
                <F label="Company type">
                  <Select
                    value={editing.company_type || "_none"}
                    onValueChange={(v) =>
                      setEditing({ ...editing, company_type: v === "_none" ? "" : v })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">—</SelectItem>
                      {COMPANY_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </F>
                <F label="Contact name">
                  <Input
                    value={editing.contact_name ?? ""}
                    onChange={(e) => setEditing({ ...editing, contact_name: e.target.value })}
                  />
                </F>
                <F label="Title">
                  <Input
                    placeholder="e.g. VP Engineering"
                    value={editing.contact_title ?? ""}
                    onChange={(e) => setEditing({ ...editing, contact_title: e.target.value })}
                  />
                </F>
                <F label="Role">
                  <Select
                    value={editing.contact_role || "_none"}
                    onValueChange={(v) =>
                      setEditing({ ...editing, contact_role: v === "_none" ? "" : v })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">—</SelectItem>
                      {ROLES.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </F>
                <F label="Email">
                  <Input
                    type="email"
                    value={editing.email ?? ""}
                    onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                  />
                </F>
                <F label="LinkedIn URL">
                  <Input
                    type="url"
                    placeholder="https://linkedin.com/in/..."
                    value={editing.linkedin_url ?? ""}
                    onChange={(e) => setEditing({ ...editing, linkedin_url: e.target.value })}
                  />
                </F>
                <F label="Website">
                  <Input
                    type="url"
                    value={editing.website ?? ""}
                    onChange={(e) => setEditing({ ...editing, website: e.target.value })}
                  />
                </F>
                <F label="Job portal URL">
                  <Input
                    type="url"
                    placeholder="Company careers page or job post"
                    value={editing.job_portal_url ?? ""}
                    onChange={(e) => setEditing({ ...editing, job_portal_url: e.target.value })}
                  />
                </F>
                <F label="Priority">
                  <Select
                    value={editing.priority || "Medium"}
                    onValueChange={(v) => setEditing({ ...editing, priority: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PRIORITIES.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </F>
                <F label="Status">
                  <Select
                    value={editing.status || "To Contact"}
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
                <F label="Date contacted">
                  <Input
                    type="date"
                    value={editing.contacted_at ?? ""}
                    onChange={(e) =>
                      setEditing({ ...editing, contacted_at: e.target.value || null })
                    }
                  />
                </F>
              </div>
              <F label="Notes">
                <Textarea
                  rows={3}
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

      {/* Cold mail compose / edit dialog */}
      <Dialog
        open={!!mailEditing}
        onOpenChange={(v) => {
          if (!v) setMailEditing(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {mailEditing?.mail.id ? "Edit cold mail" : "Compose cold mail"}
              {mailEditing && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  for {mailEditing.target.company}
                </span>
              )}
            </DialogTitle>
          </DialogHeader>
          {mailEditing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMail.mutate(mailEditing.mail);
              }}
              className="space-y-3"
            >
              <F label="Use template">
                <Select onValueChange={applyTemplate}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pick a template (built-in or yours)" />
                  </SelectTrigger>
                  <SelectContent>
                    {allTemplates.map((tpl) => (
                      <SelectItem key={tpl.id} value={tpl.id}>
                        {tpl.builtIn ? "★ " : ""}
                        {tpl.name} · {tpl.channel}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </F>
              <div className="grid gap-3 md:grid-cols-3">
                <F label="Channel">
                  <Select
                    value={mailEditing.mail.channel || "Email"}
                    onValueChange={(v) =>
                      setMailEditing({
                        ...mailEditing,
                        mail: { ...mailEditing.mail, channel: v },
                      })
                    }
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
                    value={mailEditing.mail.purpose || "Hiring inquiry"}
                    onValueChange={(v) =>
                      setMailEditing({
                        ...mailEditing,
                        mail: { ...mailEditing.mail, purpose: v },
                      })
                    }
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
                    value={mailEditing.mail.status || "Sent"}
                    onValueChange={(v) =>
                      setMailEditing({
                        ...mailEditing,
                        mail: { ...mailEditing.mail, status: v },
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MAIL_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </F>
              </div>
              <F label="Subject">
                <Input
                  value={mailEditing.mail.subject ?? ""}
                  onChange={(e) =>
                    setMailEditing({
                      ...mailEditing,
                      mail: { ...mailEditing.mail, subject: e.target.value },
                    })
                  }
                />
              </F>
              <F label="Message">
                <Textarea
                  rows={10}
                  value={mailEditing.mail.message ?? ""}
                  onChange={(e) =>
                    setMailEditing({
                      ...mailEditing,
                      mail: { ...mailEditing.mail, message: e.target.value },
                    })
                  }
                />
              </F>
              <div className="grid gap-3 md:grid-cols-2">
                <F label="Sent on">
                  <Input
                    type="date"
                    value={mailEditing.mail.sent_at ?? ""}
                    onChange={(e) =>
                      setMailEditing({
                        ...mailEditing,
                        mail: { ...mailEditing.mail, sent_at: e.target.value },
                      })
                    }
                  />
                </F>
                <F label="Reply received on">
                  <Input
                    type="date"
                    value={mailEditing.mail.reply_at ?? ""}
                    onChange={(e) =>
                      setMailEditing({
                        ...mailEditing,
                        mail: { ...mailEditing.mail, reply_at: e.target.value || null },
                      })
                    }
                  />
                </F>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setMailEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saveMail.isPending}>
                  {saveMail.isPending ? "Saving…" : "Save"}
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
