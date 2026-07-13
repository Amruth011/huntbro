import { useMemo, useState } from "react";

import { ExternalLink, Search, Pencil, Trash2, Calendar as CalendarIcon } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format, startOfWeek, differenceInDays, startOfMonth, startOfDay, isSameDay } from "date-fns";
import { STATUSES, statusVar } from "@/lib/jobs-shared";
import { TableRowsSkeleton } from "@/components/Skeletons";

export type Opportunity = {
  id: string;
  role: string;
  company: string;
  url: string | null;
  source: string | null;
  status: string;
  category: string | null;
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
};


type SortKey = "role" | "company" | "category" | "status" | "source" | "created_at";

export function OpportunityDashboard({
  opportunities, isLoading, error, readOnly, showCharts = false, onEdit, onDelete, onStatusChange, onOpenResume, viewSwitcher,
}: Props) {

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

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
    const q = search.trim().toLowerCase();
    const out = opportunities.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (categoryFilter !== "all" && (o.category ?? "") !== categoryFilter) return false;
      if (sourceFilter !== "all" && (o.source ?? "") !== sourceFilter) return false;
      if (q && !o.role.toLowerCase().includes(q) && !o.company.toLowerCase().includes(q)) return false;
      return true;
    });
    out.sort((a, b) => {
      const av = (sortKey === "created_at" ? (a.applied_date ?? a.created_at) : (a[sortKey] ?? "")) as string;
      const bv = (sortKey === "created_at" ? (b.applied_date ?? b.created_at) : (b[sortKey] ?? "")) as string;
      const cmp = av < bv ? -1 : av > bv ? 1 : 0;
      return sortDir === "asc" ? cmp : -cmp;
    });
    return out;
  }, [opportunities, search, statusFilter, categoryFilter, sourceFilter, sortKey, sortDir]);

  const now = new Date();
  const [pickedDate, setPickedDate] = useState<Date | undefined>(undefined);

  const appliedStatuses = new Set(["Applied", "Screening", "Interview R1", "Interview R2", "Final Round", "Offer",
    "Rejected — Screening", "Rejected — R1", "Rejected — R2", "Rejected — Final", "Withdrew", "Ghosted"]);
  // "Interviews reached" = anyone who reached any interview round (ongoing, offered, or rejected at that round)
  const interviewReachedStatuses = new Set([
    "Interview R1", "Interview R2", "Final Round", "Interview",
    "Rejected — R1", "Rejected — R2", "Rejected — Final",
    "Offer",
  ]);
  const offerCount = opportunities.filter((o) => o.status === "Offer").length;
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
    <div className="space-y-6">
      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <Kpi label="Jobs applied" value={appliedCount} />
        <Kpi label="Interviews reached" value={interviewCount} hint="Ongoing + rejected at any round" />
        <Kpi label="Offers" value={offerCount} />
        <Kpi label="Applied today" value={appliedToday} />
        <Kpi label="This week" value={appliedThisWeek} hint={`${appliedThisMonth} this month`} />
      </div>

      {/* Date picker — counts on a specific day */}
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2">
                <CalendarIcon className="h-4 w-4" />
                {pickedDate ? format(pickedDate, "MMM d, yyyy") : "Pick a date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar mode="single" selected={pickedDate} onSelect={setPickedDate} initialFocus />
            </PopoverContent>
          </Popover>
          {pickedDate && (
            <Button variant="ghost" size="sm" onClick={() => setPickedDate(undefined)}>Clear</Button>
          )}
        </div>
        {pickedDate ? (
          <div className="flex flex-wrap gap-4 text-sm">
            <span><span className="font-semibold tabular-nums">{appliedOnPicked}</span> <span className="text-muted-foreground"> applied</span></span>
            <span><span className="font-semibold tabular-nums">{interviewsOnPicked}</span> <span className="text-muted-foreground"> interviews</span></span>
            <span><span className="font-semibold tabular-nums">{offersOnPicked}</span> <span className="text-muted-foreground"> offers</span></span>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Pick any day to see how many you applied, interviewed, or got offers on that date.</p>
        )}
      </Card>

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
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by role or company…"
              className="pl-8"
            />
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
        </div>
      </div>

      {/* View switcher slot (Table / Kanban / Combine) */}
      {viewSwitcher && <div>{viewSwitcher}</div>}

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <Th onClick={() => toggleSort("role")} active={sortKey === "role"} dir={sortDir}>Role</Th>
                <Th onClick={() => toggleSort("company")} active={sortKey === "company"} dir={sortDir}>Company</Th>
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
                <TableRowsSkeleton rows={6} cols={readOnly ? 8 : 9} />
              ) : filtered.length === 0 ? (
                <tr><td colSpan={readOnly ? 8 : 9} className="px-3 py-8 text-center text-muted-foreground">No opportunities match your filters.</td></tr>
              ) : filtered.map((o) => (
                <tr key={o.id} className="border-t hover:bg-muted/20">
                  <td className="px-3 py-2 font-medium">{o.role}</td>
                  <td className="px-3 py-2 text-muted-foreground">{o.company}</td>
                  <td className="px-3 py-2 text-muted-foreground">{o.category ?? "—"}</td>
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
                  <td className="px-3 py-2 text-muted-foreground">{o.source ?? "—"}</td>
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
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{format(new Date(o.applied_date ?? o.created_at), "MMM d, yyyy")}</td>
                  <td className="px-3 py-2 text-right">
                    {o.url ? (
                      <a href={o.url} target="_blank" rel="noreferrer noopener" className="inline-flex text-primary hover:underline">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    ) : <span className="text-muted-foreground">—</span>}
                  </td>
                  {!readOnly && (
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex gap-1">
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

