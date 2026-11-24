import { useState, useEffect, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { STATUSES, statusVar, type Job } from "@/lib/jobs-shared";
import { GripVertical, Pencil, Check, X } from "lucide-react";
import { playNotificationSound } from "@/lib/notification-sounds";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { JobWorkflowMenu } from "@/components/JobWorkflowMenu";

type JobPatch = Partial<Pick<Job, "role" | "company" | "status">>;

type Props = {
  jobs: Job[];
  onStatusChange: (id: string, status: string) => void;
  onEditJob?: (id: string, patch: JobPatch) => void;
};

export function KanbanBoard({ jobs, onStatusChange, onEditJob }: Props) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState("");
  const [editCompany, setEditCompany] = useState("");
  const [activeStatus, setActiveStatus] = useState<string>("__all__");
  const [popId, setPopId] = useState<string | null>(null);
  const popTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Soft sound + spring pop when a card lands in a new column
  const celebrateMove = (id: string) => {
    playNotificationSound("nudge");
    setPopId(id);
    if (popTimer.current) clearTimeout(popTimer.current);
    popTimer.current = setTimeout(() => setPopId(null), 500);
  };

  // Auto-scroll vertically when dragging near viewport edges
  useEffect(() => {
    if (!draggingId) return;
    let raf = 0;
    let y = 0;
    const onMove = (e: DragEvent) => { y = e.clientY; };
    const tick = () => {
      const h = window.innerHeight;
      const edge = 90;
      if (y > 0 && y < edge) window.scrollBy(0, -16);
      else if (y > h - edge) window.scrollBy(0, 16);
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("dragover", onMove);
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("dragover", onMove);
      cancelAnimationFrame(raf);
    };
  }, [draggingId]);

  const grouped: Record<string, Job[]> = {};
  for (const s of STATUSES) grouped[s] = [];
  for (const j of jobs) {
    if (grouped[j.status]) grouped[j.status].push(j);
    else (grouped[j.status] = grouped[j.status] || []).push(j);
  }

  const handleCardKey = (e: React.KeyboardEvent<HTMLDivElement>, job: Job) => {
    // Left/right arrow — move status
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const idx = STATUSES.indexOf(job.status as (typeof STATUSES)[number]);
      if (idx === -1) return;
      const next = e.key === "ArrowLeft" ? Math.max(0, idx - 1) : Math.min(STATUSES.length - 1, idx + 1);
      if (next !== idx) { onStatusChange(job.id, STATUSES[next]); celebrateMove(job.id); }
      return;
    }
    // Enter — open detail
    if (e.key === "Enter") {
      e.preventDefault();
      navigate({ to: "/jobs/$id", params: { id: job.id } });
      return;
    }
    // Number keys 1-9 — jump to that status column
    if (/^[1-9]$/.test(e.key)) {
      const n = parseInt(e.key, 10) - 1;
      if (n < STATUSES.length && STATUSES[n] !== job.status) {
        e.preventDefault();
        onStatusChange(job.id, STATUSES[n]);
        celebrateMove(job.id);
      }
    }
  };

  const mobileList = activeStatus === "__all__" ? jobs : (grouped[activeStatus] ?? []);

  return (
    <div className="space-y-2">
      {/* Mobile: status chips + single-column list, no drag needed */}
      <div className="md:hidden space-y-3">
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          <button
            type="button"
            onClick={() => setActiveStatus("__all__")}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              activeStatus === "__all__" ? "bg-foreground text-background" : "bg-card/60 text-muted-foreground"
            }`}
          >
            All ({jobs.length})
          </button>
          {STATUSES.map((s) => {
            const c = statusVar[s] ?? "var(--muted-foreground)";
            const active = activeStatus === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setActiveStatus(s)}
                className="shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition"
                style={{
                  background: active
                    ? `color-mix(in oklch, ${c} 22%, transparent)`
                    : "color-mix(in oklch, var(--card) 60%, transparent)",
                  borderColor: active ? `color-mix(in oklch, ${c} 55%, transparent)` : undefined,
                  color: active ? `color-mix(in oklch, ${c} 85%, var(--foreground))` : undefined,
                }}
              >
                {s} ({(grouped[s] ?? []).length})
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          {mobileList.length === 0 && (
            <p className="rounded-lg border border-dashed py-8 text-center text-xs text-muted-foreground">
              Nothing in this stage yet.
            </p>
          )}
          {mobileList.map((job) => {
            const c = statusVar[job.status] ?? "var(--muted-foreground)";
            return (
              <div
                key={job.id}
                className="rounded-lg border bg-card/70 p-3 backdrop-blur-sm"
                style={{ borderLeft: `3px solid ${c}` }}
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <button
                    type="button"
                    onClick={() => navigate({ to: "/jobs/$id", params: { id: job.id } })}
                    className="min-w-0 text-left"
                  >
                    <p className="truncate text-sm font-medium leading-tight">{job.role}</p>
                    <p className="truncate text-xs text-muted-foreground">{job.company}</p>
                  </button>
                  <JobWorkflowMenu job={job} />
                  {(job.location || job.work_mode) && (
                    <span className="col-span-2 text-[10px] text-muted-foreground">
                      {job.work_mode || job.location}
                    </span>
                  )}
                </div>
                <Select value={job.status} onValueChange={(v) => onStatusChange(job.id, v)}>
                  <SelectTrigger
                    className="mt-2 h-9 w-full text-xs font-medium"
                    style={{
                      background: `color-mix(in oklch, ${c} 14%, transparent)`,
                      borderColor: `color-mix(in oklch, ${c} 45%, transparent)`,
                      color: `color-mix(in oklch, ${c} 85%, var(--foreground))`,
                    }}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    {!STATUSES.includes(job.status as (typeof STATUSES)[number]) && (
                      <SelectItem value={job.status}>{job.status}</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
            );
          })}
        </div>
      </div>

      {/* Desktop board */}
      <div className="hidden md:block space-y-2">
      <p className="text-[11px] text-muted-foreground/80">
        Tip: focus a card and use <kbd className="rounded bg-muted px-1 py-0.5 text-[10px]">←</kbd>/<kbd className="rounded bg-muted px-1 py-0.5 text-[10px]">→</kbd> to change status, <kbd className="rounded bg-muted px-1 py-0.5 text-[10px]">1–9</kbd> to jump, <kbd className="rounded bg-muted px-1 py-0.5 text-[10px]">↵</kbd> to open, <kbd className="rounded bg-muted px-1 py-0.5 text-[10px]">E</kbd> or double-click to edit. Hit <kbd className="rounded bg-muted px-1 py-0.5 text-[10px]">⌘K</kbd> anytime to search or add.
      </p>
      <div
        ref={scrollRef}
        className="flex gap-3 overflow-x-auto pb-3 -mx-1 px-1"
      >
      {STATUSES.map((status, statusIdx) => {
        const color = statusVar[status] ?? "var(--muted-foreground)";
        const isOver = overCol === status;
        return (
          <div
            key={status}
            onDragOver={(e) => { e.preventDefault(); setOverCol(status); }}
            onDragLeave={() => setOverCol((c) => (c === status ? null : c))}
            onDrop={(e) => {
              e.preventDefault();
              setOverCol(null);
              if (draggingId) {
                const job = jobs.find((j) => j.id === draggingId);
                if (job && job.status !== status) {
                  onStatusChange(draggingId, status);
                  celebrateMove(draggingId);
                }
              }
              setDraggingId(null);
            }}
            className={`flex w-64 shrink-0 flex-col rounded-lg border bg-card/60 backdrop-blur-sm transition-colors ${isOver ? "ring-2 ring-offset-1" : ""}`}
            style={isOver ? { boxShadow: `0 0 0 2px ${color}` } : undefined}
          >
            <div
              className="flex items-center justify-between rounded-t-lg border-b px-3 py-2"
              style={{ background: `color-mix(in oklch, ${color} 14%, transparent)` }}
            >
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                <span className="text-xs font-semibold">{status}</span>
                {statusIdx < 9 && (
                  <kbd className="rounded bg-background/60 px-1 py-0.5 text-[9px] font-semibold text-muted-foreground">
                    {statusIdx + 1}
                  </kbd>
                )}
              </div>
              <span className="rounded-full bg-background/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                {grouped[status].length}
              </span>
            </div>
            <div className="flex flex-col gap-2 p-2 min-h-[60px]">
              {grouped[status].length === 0 && (
                <p className="px-1 py-3 text-center text-[11px] text-muted-foreground/70">
                  Drop here
                </p>
              )}
              {grouped[status].map((job) => {
                const isFocused = focusedId === job.id;
                const isEditing = editingId === job.id;
                const beginEdit = () => {
                  if (!onEditJob) return;
                  setEditingId(job.id);
                  setEditRole(job.role);
                  setEditCompany(job.company);
                };
                const commitEdit = () => {
                  if (!onEditJob) return;
                  const patch: JobPatch = {};
                  const r = editRole.trim();
                  const c = editCompany.trim();
                  if (r && r !== job.role) patch.role = r;
                  if (c && c !== job.company) patch.company = c;
                  if (Object.keys(patch).length > 0) onEditJob(job.id, patch);
                  setEditingId(null);
                };
                const cancelEdit = () => setEditingId(null);
                if (isEditing) {
                  return (
                    <div
                      key={job.id}
                      className="rounded-md border bg-background/95 p-2 text-xs shadow-md ring-2 ring-primary"
                      style={{ borderLeft: `3px solid ${color}` }}
                    >
                      <Input
                        autoFocus
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                        placeholder="Role"
                        className="h-7 text-[12px]"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") { e.preventDefault(); commitEdit(); }
                          if (e.key === "Escape") { e.preventDefault(); cancelEdit(); }
                        }}
                      />
                      <Input
                        value={editCompany}
                        onChange={(e) => setEditCompany(e.target.value)}
                        placeholder="Company"
                        className="mt-1 h-7 text-[11px]"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") { e.preventDefault(); commitEdit(); }
                          if (e.key === "Escape") { e.preventDefault(); cancelEdit(); }
                        }}
                      />
                      <div className="mt-1.5 flex items-center justify-end gap-1">
                        <button type="button" onClick={cancelEdit} aria-label="Cancel" className="rounded p-1 text-muted-foreground hover:bg-muted">
                          <X className="h-3 w-3" />
                        </button>
                        <button type="button" onClick={commitEdit} aria-label="Save" className="rounded p-1 text-primary hover:bg-primary/10">
                          <Check className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                }
                return (
                  <div
                    key={job.id}
                    draggable
                    tabIndex={0}
                    role="button"
                    aria-label={`${job.role} at ${job.company}, status ${job.status}. Use arrow keys to change status, Enter to open, E to edit.`}
                    onFocus={() => setFocusedId(job.id)}
                    onBlur={() => setFocusedId((id) => (id === job.id ? null : id))}
                    onDoubleClick={(e) => { e.preventDefault(); beginEdit(); }}
                    onKeyDown={(e) => {
                      if (onEditJob && (e.key === "e" || e.key === "E")) {
                        e.preventDefault();
                        beginEdit();
                        return;
                      }
                      handleCardKey(e, job);
                    }}
                    onDragStart={(e) => {
                      setDraggingId(job.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => { setDraggingId(null); setOverCol(null); }}
                    className={`group relative cursor-grab rounded-md border bg-background/80 p-2 text-xs shadow-sm outline-none transition-[box-shadow,transform,opacity] duration-200 ease-out active:cursor-grabbing ${
                      draggingId === job.id ? "scale-[1.04] rotate-1 opacity-60 shadow-lg" : "hover:-translate-y-0.5 hover:shadow-md"
                    } ${popId === job.id ? "animate-kanban-pop" : ""} ${
                      isFocused ? "ring-2 ring-primary ring-offset-1" : "focus-visible:ring-2 focus-visible:ring-primary"
                    }`}
                    style={{ borderLeft: `3px solid ${color}` }}
                  >
                    <div className="flex items-start gap-1.5">
                      <GripVertical className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground/40 group-hover:text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-medium leading-tight">{job.role}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{job.company}</p>
                        {(job.location || job.work_mode) && (
                          <div className="mt-1 flex items-center gap-1.5">
                            {job.location && (
                              <span className="truncate text-[10px] text-muted-foreground/80">{job.location}</span>
                            )}
                            {job.work_mode && (
                              <span className="inline-flex items-center rounded border border-border/60 bg-muted/60 px-1 py-px text-[9px] font-medium text-foreground/80">
                                {job.work_mode}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      {onEditJob && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); beginEdit(); }}
                          aria-label="Edit inline"
                          className="opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 rounded p-1 text-muted-foreground hover:bg-muted"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <div className="mt-1 flex justify-end"><JobWorkflowMenu job={job} /></div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      </div>
      </div>
    </div>
  );
}
