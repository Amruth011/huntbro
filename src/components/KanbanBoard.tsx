import { useState, useEffect, useRef } from "react";
import { STATUSES, statusVar, type Job } from "@/lib/jobs-shared";
import { GripVertical } from "lucide-react";

type Props = {
  jobs: Job[];
  onStatusChange: (id: string, status: string) => void;
};

export function KanbanBoard({ jobs, onStatusChange }: Props) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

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

  return (
    <div
      ref={scrollRef}
      className="flex gap-3 overflow-x-auto pb-3 -mx-1 px-1"
    >
      {STATUSES.map((status) => {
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
                if (job && job.status !== status) onStatusChange(draggingId, status);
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
              {grouped[status].map((job) => (
                <div
                  key={job.id}
                  draggable
                  onDragStart={(e) => {
                    setDraggingId(job.id);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnd={() => { setDraggingId(null); setOverCol(null); }}
                  className={`group cursor-grab rounded-md border bg-background/80 p-2 text-xs shadow-sm transition active:cursor-grabbing ${draggingId === job.id ? "opacity-50" : "hover:shadow-md"}`}
                  style={{ borderLeft: `3px solid ${color}` }}
                >
                  <div className="flex items-start gap-1.5">
                    <GripVertical className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground/40 group-hover:text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium leading-tight">{job.role}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{job.company}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
