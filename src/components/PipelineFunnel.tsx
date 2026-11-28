import { Filter, Ghost } from "lucide-react";
import { pipelineFunnel, pct } from "@/lib/pipeline-funnel";

/** The dashboard's single funnel: stages reached, ghost rate and the biggest drop-off. */
export function PipelineFunnel({ jobs }: { jobs: { status: string }[] }) {
  const f = pipelineFunnel(jobs);
  if (f.applied === 0) {
    return (
      <section className="glass rounded-xl border p-4 space-y-2">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">Pipeline funnel</h2>
        </div>
        <p className="text-sm text-muted-foreground">Add your first application to see how many reach screening, interviews and offers.</p>
      </section>
    );
  }
  const stages = [
    { label: "Applied", n: f.applied, prev: f.applied },
    { label: "Screening", n: f.screening, prev: f.applied },
    { label: "Interview", n: f.interview, prev: f.screening },
    { label: "Offer", n: f.offer, prev: f.interview },
  ];
  const bottleneck = stages.slice(1).reduce((a, b) => (pct(b.n, b.prev) < pct(a.n, a.prev) ? b : a));
  return (
    <section className="glass rounded-xl border p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Filter className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold">Pipeline funnel</h2>
        <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground"><Ghost className="h-3.5 w-3.5" />{f.ghostRate}% ghosted ({f.ghosted}/{f.applied})</span>
      </div>
      <ul className="space-y-2">
        {stages.map((s, i) => (
          <li key={s.label} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-medium">{s.label} <span className="tabular-nums">{s.n}</span></span>
              <span className="tabular-nums text-muted-foreground">{i === 0 ? "100%" : `${pct(s.n, s.prev)}% from ${stages[i - 1].label}`}</span>
            </div>
            <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary transition-all" style={{ width: `${Math.max(pct(s.n, f.applied), s.n ? 2 : 0)}%` }} /></div>
          </li>
        ))}
      </ul>
      <div className="space-y-1">
        <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-destructive/70" style={{ width: `${f.ghostRate}%` }} /></div>
        <p className="text-xs text-muted-foreground">Biggest drop: reaching <b className="text-foreground">{bottleneck.label}</b> ({pct(bottleneck.n, bottleneck.prev)}%). {bottleneck.label === "Screening" ? "Tighten your resume and targeting." : bottleneck.label === "Interview" ? "Practise screening calls." : "Work on final-round prep."}</p>
      </div>
    </section>
  );
}
