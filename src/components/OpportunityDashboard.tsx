import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { EmptyState } from "@/components/EmptyState";
import { JobWorkflowMenu } from "@/components/JobWorkflowMenu";
import { KeyboardShortcutsDialog } from "@/components/KeyboardShortcutsDialog";
import { QuickLogDialog } from "@/components/QuickLogDialog";
import { JobFollowUpDialog } from "@/components/FollowUpDialog";
import { DebriefDialog } from "@/components/DebriefDialog";
import { PipelineFunnel } from "@/components/PipelineFunnel";

import { ExternalLink, Keyboard, Search, Pencil, Trash2, Plus, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { format, startOfWeek, startOfMonth, startOfDay, isSameDay, addDays, subDays } from "date-fns";
import { STATUSES, WORK_MODES, statusVar } from "@/lib/jobs-shared";
import { TableRowsSkeleton } from "@/components/Skeletons";
import { cn } from "@/lib/utils";
import { matchesJobSearch } from "@/lib/job-search";
import { moveCursor, shortcutFor, shouldIgnoreShortcut } from "@/lib/list-shortcuts";

export type Opportunity = {
  id: string;
  role: string;
  company: string;
  url: string | null;
  source: string | null;
  status: string;
  category: string | null;
  location?: string | null;
  work_mode?: string | null;
  notes?: string | null;
  created_at: string;
  applied_date?: string | null;
  resume_id?: string | null;
  resume_name?: string | null;
};

type Props = {
  opportunities: Opportunity[];
  isLoading?: boolean;
  error?: unknown;
  readOnly?: boolean;
  showCharts?: boolean;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onStatusChange?: (id: string, status: string) => void;
  onOpenResume?: (resumeId: string) => void;
  viewSwitcher?: React.ReactNode;
  /** Enables row checkboxes and the bulk action bar. */
  onBulkStatusChange?: (ids: string[], status: string) => Promise<boolean> | void;
  onBulkDelete?: (ids: string[]) => void;
};


function Missing({ label, onClick }: { label: string; onClick?: () => void }) {
  if (!onClick)
    return (
      <span
        title={`No ${label} yet`}
        className="inline-flex items-center rounded-md border border-dashed border-border/40 px-1.5 py-0.5 text-[11px] text-muted-foreground/40 select-none"
      >
        No {label}
      </span>
    );
  return (
    <button
      type="button"
      onClick={onClick}
      title={`Add ${label}`}
      className="inline-flex items-center gap-1 rounded-md border border-dashed border-border/70 px-1.5 py-0.5 text-[11px] text-muted-foreground/80 transition-colors hover:border-primary/60 hover:text-primary"
    >
      <Plus className="h-3 w-3" /> Add
    </button>
  );
}

type SortKey = "role" | "company" | "category" | "status" | "source" | "created_at";

export function OpportunityDashboard({
  opportunities, isLoading, error, readOnly, showCharts = false, onEdit, onDelete, onStatusChange, onOpenResume, viewSwitcher,
  onBulkStatusChange, onBulkDelete,
}: Props) {
  const selectable = !readOnly && !!(onBulkStatusChange || onBulkDelete);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [workModeFilter, setWorkModeFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setCategoryFilter("all");
    setSourceFilter("all");
    setWorkModeFilter("all");
  };

  const statuses = useMemo(
    () => Array.from(new Set(opportunities.map((o) => o.status))).sort(),
    [opportunities],
  );
  const categories = useMemo(
    () => Array.from(new Set(opportunities.map((o) => o.category).filter(Boolean) as string[])).sort(),
    [opportunities],
  );
  const sources = useMemo(
    () => Array.from(new Set(opportunities.map((o) => o.source).filter(Boolean) as string[])).sort(),
    [opportunities],
  );

  const filtered = useMemo(() => {
    const out = opportunities.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (categoryFilter !== "all" && (o.category ?? "") !== categoryFilter) return false;
      if (sourceFilter !== "all" && (o.source ?? "") !== sourceFilter) return false;
      if (workModeFilter !== "all" && (o.work_mode ?? "") !== workModeFilter) return false;
      if (!matchesJobSearch(o, search)) return false;
      return true;
    });
    out.sort((a, b) => {
      const av = (sortKey === "created_at" ? (a.applied_date ?? a.created_at) : (a[sortKey] ?? "")) as string;
      const bv = (sortKey === "created_at" ? (b.applied_date ?? b.created_at) : (b[sortKey] ?? "")) as string;
      const cmp = av < bv ? -1 : av > bv ? 1 : 0;
      return sortDir === "asc" ? cmp : -cmp;
    });
    return out;
  }, [opportunities, search, statusFilter, categoryFilter, sourceFilter, workModeFilter, sortKey, sortDir]);

  // Selection only ever covers rows the user can currently see.
  useEffect(() => {
    setSelected((prev) => {
      if (prev.size === 0) return prev;
      const visible = new Set(filtered.map((o) => o.id));
      const next = new Set([...prev].filter((id) => visible.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [filtered]);
  const selectedIds = filtered.filter((o) => selected.has(o.id)).map((o) => o.id);
  const allSelected = filtered.length > 0 && selectedIds.length === filtered.length;
  const toggleRow = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
  const toggleAll = (on: boolean) => setSelected(on ? new Set(filtered.map((o) => o.id)) : new Set());
  const clearSelection = () => setSelected(new Set());

  // Keyboard shortcuts: one highlighted row, driven by j/k, acted on by x/Enter/e/l/b.
  const navigate = useNavigate();
  const searchRef = useRef<HTMLInputElement>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [logJob, setLogJob] = useState<Opportunity | null>(null);
  const [followJob, setFollowJob] = useState<Opportunity | null>(null);
  const [debriefJob, setDebriefJob] = useState<Opportunity | null>(null);
  const canAct = !readOnly && !!onEdit;
  const activeIndex = activeId ? filtered.findIndex((o) => o.id === activeId) : -1;
  const activeJob = activeIndex >= 0 ? filtered[activeIndex] : undefined;
  useEffect(() => {
    if (activeId && activeIndex === -1) setActiveId(null);
  }, [activeId, activeIndex]);
  useEffect(() => {
    if (!activeId) return;
    const rows = document.querySelectorAll<HTMLElement>(`[data-job-row="${CSS.escape(activeId)}"]`);
    rows.forEach((row) => { if (row.offsetParent !== null) row.scrollIntoView({ block: "nearest" }); });
  }, [activeId]);
  const keyState = useRef({ filtered, activeJob, activeId, selectable, canAct, onEdit });
  keyState.current = { filtered, activeJob, activeId, selectable, canAct, onEdit };
  useEffect(() => {
    if (readOnly) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat && e.key !== "j" && e.key !== "k") return;
      const action = shortcutFor(e);
      if (!action || shouldIgnoreShortcut(e.target)) return;
      // Enter on a focused button or link keeps its own meaning.
      if (action === "open" && e.key === "Enter" && e.target instanceof HTMLElement && e.target.closest("button, a, [role='checkbox']")) return;
      const st = keyState.current;
      const job = st.activeJob;
      switch (action) {
        case "search": e.preventDefault(); searchRef.current?.focus(); return;
        case "help": e.preventDefault(); setHelpOpen(true); return;
        case "next": case "prev":
          e.preventDefault();
          setActiveId(moveCursor(st.filtered.map((o) => o.id), st.activeId, action === "next" ? 1 : -1));
          return;
        case "escape": setActiveId(null); setSelected(new Set()); return;
      }
      if (!job) return;
      switch (action) {
        case "toggle":
          if (!st.selectable) return;
          e.preventDefault();
          setSelected((prev) => { const next = new Set(prev); if (next.has(job.id)) next.delete(job.id); else next.add(job.id); return next; });
          return;
        case "open": if (!st.canAct) return; e.preventDefault(); void navigate({ to: "/jobs/$id", params: { id: job.id } }); return;
        case "edit": if (!st.canAct) return; e.preventDefault(); st.onEdit?.(job.id); return;
        case "log": if (!st.canAct) return; e.preventDefault(); setLogJob(job); return;
        case "followup": if (!st.canAct) return; e.preventDefault(); setFollowJob(job); return;
        case "debrief": if (!st.canAct) return; e.preventDefault(); setDebriefJob(job); return;
        case "briefing": if (!st.canAct) return; e.preventDefault(); void navigate({ to: "/briefing/$id", params: { id: job.id } }); return;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [readOnly, navigate]);

  const now = new Date();
  const [pickedDate, setPickedDate] = useState<Date | undefined>(undefined);

  const appliedStatuses = new Set(["Applied", "Screening", "Interview R1", "Interview R2", "Final Round", "Offer",
    "Joined", "Offer Declined", "Fired / Laid Off",
    "Rejected — Screening", "Rejected — R1", "Rejected — R2", "Rejected — Final", "Withdrew", "Ghosted"]);
  // "Interviews reached" = anyone who reached any interview round (ongoing, offered, or rejected at that round)
  const interviewReachedStatuses = new Set([
    "Interview R1", "Interview R2", "Final Round", "Interview",
    "Rejected — R1", "Rejected — R2", "Rejected — Final",
    "Offer", "Joined", "Offer Declined", "Fired / Laid Off",
  ]);
  const offerCount = opportunities.filter((o) =>
    ["Offer", "Joined", "Offer Declined", "Fired / Laid Off"].includes(o.status)).length;
  const appliedCount = opportunities.filter((o) => appliedStatuses.has(o.status)).length;
  const interviewCount = opportunities.filter((o) => interviewReachedStatuses.has(o.status)).length;

  const dateOf = (o: Opportunity) => new Date(o.applied_date ?? o.created_at);
  const todayStart = startOfDay(now);
  const weekStart = startOfWeek(now);
  const monthStart = startOfMonth(now);
  const appliedToday = opportunities.filter((o) => appliedStatuses.has(o.status) && isSameDay(dateOf(o), todayStart)).length;
  const appliedThisWeek = opportunities.filter((o) => appliedStatuses.has(o.status) && dateOf(o) >= weekStart).length;
  const appliedThisMonth = opportunities.filter((o) => appliedStatuses.has(o.status) && dateOf(o) >= monthStart).length;
  const appliedOnPicked = pickedDate
    ? opportunities.filter((o) => appliedStatuses.has(o.status) && isSameDay(dateOf(o), pickedDate)).length
    : null;
  const interviewsOnPicked = pickedDate
    ? opportunities.filter((o) => interviewReachedStatuses.has(o.status) && isSameDay(dateOf(o), pickedDate)).length
    : null;
  const offersOnPicked = pickedDate
    ? opportunities.filter((o) => o.status === "Offer" && isSameDay(dateOf(o), pickedDate)).length
    : null;

  const byStatus = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of opportunities) map.set(o.status, (map.get(o.status) ?? 0) + 1);
    return Array.from(map, ([status, count]) => ({ status, count }));
  }, [opportunities]);

  const byWeek = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of opportunities) {
      const wk = format(startOfWeek(new Date(o.created_at)), "MMM d");
      map.set(wk, (map.get(wk) ?? 0) + 1);
    }
    return Array.from(map, ([week, count]) => ({ week, count }));
  }, [opportunities]);

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(k); setSortDir("asc"); }
  };

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center">
        <p className="font-medium text-destructive">Error loading opportunities</p>
        <p className="mt-1 text-sm text-muted-foreground">Please refresh the page or try again later.</p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-6", selectable && selectedIds.length > 0 && "pb-28 md:pb-20")}>
      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <Kpi label="Jobs applied" value={appliedCount} />
        <Kpi label="Interviews reached" value={interviewCount} hint="Ongoing + rejected at any round" />
        <Kpi label="Offers" value={offerCount} />
        <Kpi label="Applied today" value={appliedToday} />
        <Kpi label="This week" value={appliedThisWeek} hint={`${appliedThisMonth} this month`} />
      </div>

      {/* Funnel + Heatmap */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PipelineFunnel jobs={opportunities} />
        <HeatmapWidget
          opportunities={opportunities}
          pickedDate={pickedDate}
          onPick={setPickedDate}
          appliedOnPicked={appliedOnPicked}
          interviewsOnPicked={interviewsOnPicked}
          offersOnPicked={offersOnPicked}
        />
      </div>


      {/* Charts */}
      {showCharts && (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-medium">Opportunities by status</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byStatus}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="status" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={60} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-medium">Created per week</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={byWeek}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="hsl(var(--primary))" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
      )}

      {/* Filters + actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") { if (search) setSearch(""); else e.currentTarget.blur(); }
                if (e.key === "Enter" && !readOnly && filtered.length > 0) { e.currentTarget.blur(); setActiveId(filtered[0]?.id ?? null); }
              }}
              placeholder="Search company, role, location, notes…"
              aria-label="Search applications"
              className="pl-8 pr-9"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            {!search && !readOnly && (
              <kbd aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border bg-muted px-1.5 font-mono text-[11px] text-muted-foreground sm:block">/</kbd>
            )}
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="sm:w-44"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {statuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="sm:w-44"><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sourceFilter} onValueChange={setSourceFilter}>
            <SelectTrigger className="sm:w-44"><SelectValue placeholder="Source" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sources</SelectItem>
              {sources.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={workModeFilter} onValueChange={setWorkModeFilter}>
            <SelectTrigger className="sm:w-40"><SelectValue placeholder="Work mode" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All modes</SelectItem>
              {WORK_MODES.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* View switcher slot (Table / Kanban / Combine) */}
      {(viewSwitcher || !readOnly) && (
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">{viewSwitcher}</div>
          {!readOnly && (
            <Button variant="ghost" size="sm" className="hidden shrink-0 text-muted-foreground sm:inline-flex" onClick={() => setHelpOpen(true)} title="Keyboard shortcuts (?)">
              <Keyboard className="mr-1.5 h-4 w-4" />Shortcuts
            </Button>
          )}
        </div>
      )}

      {/* Mobile card list (below sm) */}
      <div className="space-y-2 sm:hidden">
        {selectable && !isLoading && filtered.length > 0 && (
          <label className="flex items-center gap-2 px-1 text-xs font-medium text-muted-foreground">
            <Checkbox checked={allSelected} onCheckedChange={(v) => toggleAll(v === true)} aria-label="Select all applications" className="h-5 w-5" />
            Select all ({filtered.length})
          </label>
        )}
        {isLoading ? (
          <>
            {[0, 1, 2, 3].map((i) => (
              <Card key={i} className="h-28 animate-pulse bg-muted/40 p-4" />
            ))}
          </>
        ) : filtered.length === 0 ? (
          opportunities.length === 0 ? (
            <EmptyState
              title="No applications tracked yet"
              description="Every job you apply to lands here — role, company, resume used and where it stands."
            />
          ) : (
            <EmptyState
              title="Nothing matches these filters"
              description="Try clearing the search or widening status, category and source."
              actionLabel="Clear filters"
              onAction={clearFilters}
            />
          )
        ) : (
          filtered.map((o) => {
            const color = statusVar[o.status] ?? "var(--muted-foreground)";
            const chip = {
              background: `color-mix(in oklch, ${color} 14%, transparent)`,
              borderColor: `color-mix(in oklch, ${color} 45%, transparent)`,
              color: `color-mix(in oklch, ${color} 85%, var(--foreground))`,
            } as React.CSSProperties;
            return (
              <Card key={o.id} data-job-row={o.id} className={cn("p-3", selected.has(o.id) && "ring-2 ring-primary/50", activeId === o.id && "outline-2 outline-offset-2 outline-primary")} style={{ borderLeft: `3px solid ${color}` }}>
                <div className={cn("grid items-start gap-2", selectable ? "grid-cols-[auto_minmax(0,1fr)_auto]" : "grid-cols-[minmax(0,1fr)_auto]")}>
                  {selectable && (
                    <Checkbox
                      checked={selected.has(o.id)}
                      onCheckedChange={(v) => toggleRow(o.id, v === true)}
                      aria-label={`Select ${o.role} at ${o.company}`}
                      className="mt-0.5 h-5 w-5"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{o.role}</p>
                    <p className="truncate text-xs text-muted-foreground">{o.company}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    {o.url && (
                      <a
                        href={o.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        aria-label="Open job link"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-primary"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                    {!readOnly && onEdit && (
                      <Button variant="ghost" size="icon" onClick={() => onEdit(o.id)} aria-label="Edit">
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                    {!readOnly && onDelete && (
                      <Button variant="ghost" size="icon" onClick={() => onDelete(o.id)} aria-label="Delete">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                    {!readOnly && onEdit && <JobWorkflowMenu job={o} />}
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="whitespace-nowrap">
                    {format(new Date(o.applied_date ?? o.created_at), "MMM d, yyyy")}
                  </span>
                  {o.location && <span className="truncate">· {o.location}</span>}
                  {o.work_mode && (
                    <span className="inline-flex items-center rounded border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium text-foreground/80">
                      {o.work_mode}
                    </span>
                  )}
                  {o.source && (
                    <span className="inline-flex items-center rounded border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium text-foreground/80">
                      {o.source}
                    </span>
                  )}
                </div>

                <div className="mt-2 flex items-center gap-2">
                  {!readOnly && onStatusChange ? (
                    <Select value={o.status} onValueChange={(v) => onStatusChange(o.id, v)}>
                      <SelectTrigger className="h-9 flex-1 text-xs font-medium" style={chip}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        {!STATUSES.includes(o.status as typeof STATUSES[number]) && (
                          <SelectItem value={o.status}>{o.status}</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium" style={chip}>
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
                      {o.status}
                    </span>
                  )}
                  {o.resume_id && o.resume_name ? (
                    onOpenResume ? (
                      <button
                        type="button"
                        onClick={() => onOpenResume(o.resume_id!)}
                        className="min-w-0 truncate text-xs text-primary underline-offset-2 hover:underline"
                        title={o.resume_name}
                      >
                        {o.resume_name}
                      </button>
                    ) : (
                      <span className="min-w-0 truncate text-xs text-muted-foreground">{o.resume_name}</span>
                    )
                  ) : (
                    <Missing label="resume" onClick={onEdit && !readOnly ? () => onEdit(o.id) : undefined} />
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Table (sm and up) */}
      <Card className="hidden overflow-hidden sm:block">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">

            <thead className="bg-muted/40 text-left text-xs uppercase text-muted-foreground">
              <tr>
                {selectable && (
                  <th className="w-10 px-3 py-2">
                    <Checkbox
                      checked={allSelected ? true : selectedIds.length > 0 ? "indeterminate" : false}
                      onCheckedChange={(v) => toggleAll(v === true)}
                      aria-label="Select all applications"
                    />
                  </th>
                )}
                <Th onClick={() => toggleSort("role")} active={sortKey === "role"} dir={sortDir}>Role</Th>
                <Th onClick={() => toggleSort("company")} active={sortKey === "company"} dir={sortDir}>Company</Th>
                <th className="px-3 py-2">Location</th>
                <Th onClick={() => toggleSort("category")} active={sortKey === "category"} dir={sortDir}>Category</Th>
                <Th onClick={() => toggleSort("status")} active={sortKey === "status"} dir={sortDir}>Status</Th>
                <Th onClick={() => toggleSort("source")} active={sortKey === "source"} dir={sortDir}>Source</Th>
                <th className="px-3 py-2">Resume</th>
                <Th onClick={() => toggleSort("created_at")} active={sortKey === "created_at"} dir={sortDir}>Applied</Th>
                <th className="px-3 py-2 text-right">Link</th>
                {!readOnly && <th className="px-3 py-2 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableRowsSkeleton rows={6} cols={(readOnly ? 9 : 10) + (selectable ? 1 : 0)} />
              ) : filtered.length === 0 ? (
                <tr><td colSpan={(readOnly ? 9 : 10) + (selectable ? 1 : 0)} className="p-3">
                  {opportunities.length === 0 ? (
                    <EmptyState
                      title="No applications tracked yet"
                      description="Every job you apply to lands here — role, company, resume used and where it stands."
                      className="border-0 bg-transparent py-8"
                    />
                  ) : (
                    <EmptyState
                      title="Nothing matches these filters"
                      description="Try clearing the search or widening status, category and source."
                      actionLabel="Clear filters"
                      onAction={clearFilters}
                      className="border-0 bg-transparent py-8"
                    />
                  )}
                </td></tr>
              ) : filtered.map((o) => (
                <tr key={o.id} data-job-row={o.id} data-active={activeId === o.id || undefined} className={cn("border-t hover:bg-muted/20", selected.has(o.id) && "bg-primary/5", activeId === o.id && "bg-accent/60 outline-2 -outline-offset-2 outline-primary")}>
                  {selectable && (
                    <td className="px-3 py-2">
                      <Checkbox
                        checked={selected.has(o.id)}
                        onCheckedChange={(v) => toggleRow(o.id, v === true)}
                        aria-label={`Select ${o.role} at ${o.company}`}
                      />
                    </td>
                  )}
                  <td className="px-3 py-2 font-medium">{o.role}</td>
                  <td className="px-3 py-2 text-muted-foreground">{o.company}</td>
                  <td className="px-3 py-2 text-muted-foreground">
                    <div className="flex items-center gap-1.5 whitespace-nowrap">
                      <span className="truncate max-w-[140px]">{o.location || <Missing label="location" onClick={onEdit && !readOnly ? () => onEdit(o.id) : undefined} />}</span>
                      {o.work_mode && (
                        <span className="inline-flex items-center rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium text-foreground/80">
                          {o.work_mode}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{o.category || <Missing label="category" onClick={onEdit && !readOnly ? () => onEdit(o.id) : undefined} />}</td>
                  <td className="px-3 py-2">
                    {(() => {
                      const color = statusVar[o.status] ?? "var(--muted-foreground)";
                      const style = {
                        background: `color-mix(in oklch, ${color} 14%, transparent)`,
                        borderColor: `color-mix(in oklch, ${color} 45%, transparent)`,
                        color: `color-mix(in oklch, ${color} 85%, var(--foreground))`,
                      } as React.CSSProperties;
                      if (!readOnly && onStatusChange) {
                        return (
                          <Select value={o.status} onValueChange={(v) => onStatusChange(o.id, v)}>
                            <SelectTrigger className="h-8 w-40 text-xs font-medium" style={style}><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                              {!STATUSES.includes(o.status as typeof STATUSES[number]) && (
                                <SelectItem value={o.status}>{o.status}</SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                        );
                      }
                      return (
                        <span className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium" style={style}>
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
                          {o.status}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{o.source || <Missing label="source" onClick={onEdit && !readOnly ? () => onEdit(o.id) : undefined} />}</td>
                  <td className="px-3 py-2">
                    {o.resume_id && o.resume_name ? (
                      onOpenResume ? (
                        <button
                          type="button"
                          onClick={() => onOpenResume(o.resume_id!)}
                          className="inline-flex max-w-[180px] items-center gap-1 truncate text-primary hover:underline"
                          title={o.resume_name}
                        >
                          <span className="truncate">{o.resume_name}</span>
                        </button>
                      ) : (
                        <span className="truncate text-muted-foreground" title={o.resume_name}>{o.resume_name}</span>
                      )
                    ) : (
                      <Missing label="resume" onClick={onEdit && !readOnly ? () => onEdit(o.id) : undefined} />
                    )}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{format(new Date(o.applied_date ?? o.created_at), "MMM d, yyyy")}</td>
                  <td className="px-3 py-2 text-right">
                    {o.url ? (
                      <a href={o.url} target="_blank" rel="noreferrer noopener" className="inline-flex text-primary hover:underline">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    ) : <Missing label="link" onClick={onEdit && !readOnly ? () => onEdit(o.id) : undefined} />}
                  </td>
                  {!readOnly && (
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex gap-1">
                        {onEdit && <JobWorkflowMenu job={o} />}
                        {onEdit && (
                          <Button variant="ghost" size="icon" onClick={() => onEdit(o.id)} aria-label="Edit">
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                        {onDelete && (
                          <Button variant="ghost" size="icon" onClick={() => onDelete(o.id)} aria-label="Delete">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {selectable && selectedIds.length > 0 && (
        <div
          role="region"
          aria-label="Bulk actions"
          className="fixed inset-x-3 bottom-20 z-30 mx-auto max-w-xl rounded-xl border bg-popover p-2 text-popover-foreground shadow-lg md:bottom-6 md:left-64 md:right-0"
        >
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex">
            <p className="min-w-0 truncate px-1 text-sm font-medium sm:flex-1">{selectedIds.length} selected</p>
            <Button variant="ghost" size="icon" onClick={clearSelection} aria-label="Clear selection" className="sm:order-last">
              <X className="h-4 w-4" />
            </Button>
            <div className="col-span-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex">
              {onBulkStatusChange && (
                <Select
                  value=""
                  onValueChange={async (v) => {
                    const ok = await onBulkStatusChange(selectedIds, v);
                    if (ok !== false) clearSelection();
                  }}
                >
                  <SelectTrigger className="h-9 sm:w-44" aria-label="Move selected to status">
                    <SelectValue placeholder="Move to…" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
              {onBulkDelete && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 text-destructive hover:text-destructive"
                  onClick={() => { onBulkDelete(selectedIds); clearSelection(); }}
                >
                  <Trash2 className="mr-1 h-4 w-4" />Delete
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {!readOnly && (
        <>
          <p className="sr-only" aria-live="polite">
            {activeJob ? `Application ${activeIndex + 1} of ${filtered.length}: ${activeJob.role} at ${activeJob.company}` : ""}
          </p>
          <KeyboardShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} />
          {logJob && <QuickLogDialog job={logJob} open onOpenChange={(o) => { if (!o) setLogJob(null); }} />}
          {followJob && <JobFollowUpDialog job={followJob} open onOpenChange={(o) => { if (!o) setFollowJob(null); }} />}
          {debriefJob && <DebriefDialog job={debriefJob} open onOpenChange={(o) => { if (!o) setDebriefJob(null); }} />}
        </>
      )}
    </div>
  );
}

function Kpi({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-[10px] text-muted-foreground">{hint}</p>}
    </Card>
  );
}

function Th({
  children, onClick, active, dir,
}: { children: React.ReactNode; onClick: () => void; active: boolean; dir: "asc" | "desc" }) {
  return (
    <th className="px-3 py-2">
      <button onClick={onClick} className="inline-flex items-center gap-1 font-medium hover:text-foreground">
        {children}
        {active && <span className="text-[10px]">{dir === "asc" ? "▲" : "▼"}</span>}
      </button>
    </th>
  );
}

// ---------- Shared status sets ----------
const POST_OFFER = ["Offer", "Joined", "Offer Declined", "Fired / Laid Off"];
const APPLIED_ANY = new Set([
  "Applied", "Screening", "Interview R1", "Interview R2", "Final Round",
  "Interview", ...POST_OFFER, "Rejected — Direct", "Rejected — Screening",
  "Rejected — R1", "Rejected — R2", "Rejected — Final", "Withdrew", "Ghosted",
]);

// ---------- Contribution heatmap ----------
function HeatmapWidget({
  opportunities, pickedDate, onPick,
  appliedOnPicked, interviewsOnPicked, offersOnPicked,
}: {
  opportunities: Opportunity[];
  pickedDate: Date | undefined;
  onPick: (d: Date | undefined) => void;
  appliedOnPicked: number | null;
  interviewsOnPicked: number | null;
  offersOnPicked: number | null;
}) {
  const WEEKS = 14;
  const today = startOfDay(new Date());
  // grid end = Saturday of this week; start = go back WEEKS
  const gridEnd = addDays(startOfWeek(today), 6);
  const gridStart = subDays(gridEnd, WEEKS * 7 - 1);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of opportunities) {
      if (!APPLIED_ANY.has(o.status)) continue;
      const d = startOfDay(new Date(o.applied_date ?? o.created_at));
      if (d < gridStart || d > gridEnd) continue;
      const key = format(d, "yyyy-MM-dd");
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [opportunities, gridStart, gridEnd]);

  const max = Math.max(1, ...counts.values());
  const level = (n: number) => {
    if (n === 0) return 0;
    const r = n / max;
    if (r > 0.75) return 4;
    if (r > 0.5) return 3;
    if (r > 0.25) return 2;
    return 1;
  };
  const bg = ["bg-muted/40", "bg-primary/20", "bg-primary/40", "bg-primary/70", "bg-primary"];

  const columns: Date[][] = [];
  for (let w = 0; w < WEEKS; w++) {
    const col: Date[] = [];
    for (let d = 0; d < 7; d++) col.push(addDays(gridStart, w * 7 + d));
    columns.push(col);
  }

  const totalInRange = Array.from(counts.values()).reduce((a, b) => a + b, 0);

  const stats = useMemo(() => {
    const at = (d: Date) => counts.get(format(d, "yyyy-MM-dd")) ?? 0;
    let streak = 0;
    for (let i = 0; i < WEEKS * 7; i++) {
      const d = subDays(today, i);
      const c = at(d);
      if (c > 0) streak++;
      else if (i > 0 || c === 0) break;
    }
    let daysSince: number | null = null;
    for (let i = 0; i < WEEKS * 7; i++) {
      if (at(subDays(today, i)) > 0) { daysSince = i; break; }
    }
    const weekStart = startOfWeek(today);
    let thisWeek = 0, lastWeek = 0;
    for (let i = 0; i < 7; i++) {
      thisWeek += at(addDays(weekStart, i));
      lastWeek += at(subDays(weekStart, 7 - i));
    }
    return { streak, daysSince, thisWeek, lastWeek };
  }, [counts, today]);

  const trend = stats.thisWeek - stats.lastWeek;

  return (
    <Card className="p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="text-sm font-medium">Applications per day</h3>
        <span className="text-[11px] text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">{totalInRange}</span> in last {WEEKS} weeks
        </span>
      </div>

      <div className="mb-3 grid grid-cols-3 gap-2">
        <div className="rounded-md border bg-background/50 p-2">
          <div className="text-lg font-semibold tabular-nums">{stats.thisWeek}</div>
          <div className="text-[10px] text-muted-foreground">
            this week{" "}
            <span className={cn(trend > 0 ? "text-emerald-600" : trend < 0 ? "text-destructive" : "")}>
              {trend > 0 ? `+${trend}` : trend < 0 ? trend : "±0"} vs last
            </span>
          </div>
        </div>
        <div className="rounded-md border bg-background/50 p-2">
          <div className="text-lg font-semibold tabular-nums">{stats.streak}</div>
          <div className="text-[10px] text-muted-foreground">day streak</div>
        </div>
        <div className="rounded-md border bg-background/50 p-2">
          <div className="text-lg font-semibold tabular-nums">
            {stats.daysSince === null ? "—" : stats.daysSince}
          </div>
          <div className="text-[10px] text-muted-foreground">
            {stats.daysSince === 0 ? "applied today" : "days since last apply"}
          </div>
        </div>
      </div>


      <div className="flex gap-[3px] overflow-x-auto">
        {columns.map((col, i) => (
          <div key={i} className="flex flex-col gap-[3px]">
            {col.map((d) => {
              const inFuture = d > today;
              const key = format(d, "yyyy-MM-dd");
              const c = counts.get(key) ?? 0;
              const isPicked = pickedDate && isSameDay(pickedDate, d);
              return (
                <button
                  key={key}
                  type="button"
                  disabled={inFuture}
                  onClick={() => onPick(isPicked ? undefined : d)}
                  title={`${format(d, "MMM d, yyyy")} — ${c} applied`}
                  className={cn(
                    "h-3.5 w-3.5 rounded-[3px] transition-transform",
                    inFuture ? "bg-transparent" : bg[level(c)],
                    !inFuture && "hover:ring-1 hover:ring-primary hover:scale-110",
                    isPicked && "ring-2 ring-primary",
                  )}
                />
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between text-[10px] text-muted-foreground">
        <span>{format(gridStart, "MMM d")} — {format(gridEnd, "MMM d")}</span>
        <div className="flex items-center gap-1">
          <span>Less</span>
          {bg.map((b, i) => <span key={i} className={cn("h-2.5 w-2.5 rounded-[2px]", b)} />)}
          <span>More</span>
        </div>
      </div>

      <div className="mt-3 border-t pt-3">
        {pickedDate ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-xs text-muted-foreground">{format(pickedDate, "EEE, MMM d, yyyy")}</span>
            <div className="flex flex-wrap gap-3">
              <span><span className="font-semibold tabular-nums">{appliedOnPicked}</span> <span className="text-muted-foreground">applied</span></span>
              <span><span className="font-semibold tabular-nums">{interviewsOnPicked}</span> <span className="text-muted-foreground">interviews</span></span>
              <span><span className="font-semibold tabular-nums">{offersOnPicked}</span> <span className="text-muted-foreground">offers</span></span>
              <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => onPick(undefined)}>Clear</Button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Click any square to see what you did on that day.</p>
        )}
      </div>
    </Card>
  );
}


