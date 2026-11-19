import { useMemo, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { companySignals, type SignalPost } from "@/lib/company-signals";

const tone = { High: "bg-destructive/15 text-destructive", Moderate: "bg-secondary text-secondary-foreground", Low: "bg-primary/10 text-primary" };

export function CompanyScoreboard({ posts, onPick }: { posts: SignalPost[]; onPick?: (company: string) => void }) {
  const [q, setQ] = useState("");
  const rows = useMemo(() => companySignals(posts).filter((s) => s.company.toLowerCase().includes(q.toLowerCase())).slice(0, 8), [posts, q]);
  return (
    <details className="rounded-2xl border bg-card p-3">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
        <ShieldAlert className="h-4 w-4 text-primary" /> Company Ghosting Scoreboard
      </summary>
      <p className="mt-2 text-xs text-muted-foreground">Based on Hunter Feed posts that name a company. Community signals, not verified facts.</p>
      <Input className="mt-2 h-9" placeholder="Search company…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search company scoreboard" />
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No company posts yet. Tag a company when you post to grow the board.</p>
      ) : (
        <ul className="mt-3 divide-y">
          {rows.map((s) => (
            <li key={s.company}>
              <button type="button" onClick={() => onPick?.(s.company)} className="flex min-h-11 w-full items-center justify-between gap-2 py-2 text-left">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{s.company}</span>
                  <span className="text-xs text-muted-foreground">{s.posts} posts · {s.interviews} interview · {s.ghostMentions} ghosting mentions · {s.wins} wins</span>
                </span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${tone[s.risk]}`}>{s.risk} risk</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
