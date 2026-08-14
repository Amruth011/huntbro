import { undoableChange } from "@/lib/undo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  runHuntAgent,
  listHuntActivity,
  markSavedExpired,
  markSavedIgnored,
  deleteSavedJob,
  type HuntPick,
  type HuntResult,
} from "@/lib/agents/hunt.functions";
import { uniqueActiveHuntPicks } from "@/lib/agents/hunt-shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, ExternalLink, CheckCircle2, Loader2, Clock, X, Ban, EyeOff, Trash2 } from "lucide-react";

function formatDeadline(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  const days = Math.round((d.getTime() - Date.now()) / 86400000);
  if (days < 0) return "expired";
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days <= 7) return `in ${days}d`;
  return d.toLocaleDateString();
}

function priorityTone(p: string): "default" | "destructive" | "secondary" {
  if (p === "High") return "destructive";
  if (p === "Low") return "secondary";
  return "default";
}

function PickRow({
  pick,
  onApplied,
  onExpired,
  onIgnored,
  onDeleted,
}: {
  pick: HuntPick;
  onApplied: (id: string) => void;
  onExpired: (id: string) => void;
  onIgnored: (id: string) => void;
  onDeleted: (id: string) => void;
}) {
  const deadline = formatDeadline(pick.deadline_at);
  return (
    <div className="rounded-md border bg-background/60 p-3 space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium text-sm truncate">{pick.title}</div>
          {pick.company && (
            <div className="text-xs text-muted-foreground truncate">{pick.company}</div>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Badge variant={priorityTone(pick.priority)} className="text-[10px]">
            {pick.priority}
          </Badge>
          {deadline && (
            <Badge variant="outline" className="text-[10px] gap-1">
              <Clock className="h-3 w-3" />
              {deadline}
            </Badge>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground italic">"{pick.reason}"</p>
      <div className="text-xs">
        <span className="font-medium">Next: </span>
        {pick.next_step}
      </div>
      {pick.suggested_resume_name && (
        <div className="text-[11px] text-muted-foreground">
          Suggested resume: <span className="font-medium">{pick.suggested_resume_name}</span>
        </div>
      )}
      <div className="flex gap-2 pt-1 flex-wrap">
        {pick.url && (
          <Button asChild size="sm" variant="outline" className="h-7 text-xs">
            <a href={pick.url} target="_blank" rel="noreferrer">
              Open <ExternalLink className="h-3 w-3 ml-1" />
            </a>
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs"
          onClick={() => onApplied(pick.saved_job_id)}
        >
          <CheckCircle2 className="h-3 w-3 mr-1" />
          Mark applied
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs"
          onClick={() => onIgnored(pick.saved_job_id)}
        >
          <EyeOff className="h-3 w-3 mr-1" />
          Ignore
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs text-destructive hover:text-destructive"
          onClick={() => onExpired(pick.saved_job_id)}
        >
          <Ban className="h-3 w-3 mr-1" />
          Mark expired
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs text-destructive hover:text-destructive"
          onClick={() => onDeleted(pick.saved_job_id)}
        >
          <Trash2 className="h-3 w-3 mr-1" />
          Delete
        </Button>
      </div>
    </div>
  );
}

function removePickFromRuns(
  runs: import("@/lib/agents/hunt.functions").AgentRunRow[] | undefined,
  savedJobId: string,
) {
  return runs?.map((run) => {
    const output = run.output as HuntResult | null;
    if (!output || !Array.isArray(output.picks)) return run;
    return {
      ...run,
      output: {
        ...output,
        picks: output.picks.filter((pick) => pick.saved_job_id !== savedJobId),
      },
    };
  });
}

export function AgentActivity() {
  const qc = useQueryClient();
  const listFn = useServerFn(listHuntActivity);
  const runFn = useServerFn(runHuntAgent);
  const navigate = useNavigate();
  const expireFn = useServerFn(markSavedExpired);
  const ignoreFn = useServerFn(markSavedIgnored);
  const deleteFn = useServerFn(deleteSavedJob);
  const [dismissedRunId, setDismissedRunId] = useState<string | null>(null);
  const [hasRunThisSession, setHasRunThisSession] = useState(false);

  const { data: runs } = useQuery({
    queryKey: ["hunt-activity"],
    queryFn: async () => (await listFn()) as unknown as import("@/lib/agents/hunt.functions").AgentRunRow[],
    enabled: hasRunThisSession,
  });


  const runMut = useMutation({
    mutationFn: () => runFn(),
    onSuccess: (res: HuntResult) => {
      const newId = `local-${Date.now()}`;
      setDismissedRunId(null);
      setHasRunThisSession(true);

      qc.setQueryData(["hunt-activity"], (prev: import("@/lib/agents/hunt.functions").AgentRunRow[] | undefined) => {
        const synthetic: import("@/lib/agents/hunt.functions").AgentRunRow = {
          id: newId,
          agent: "hunt",
          action: "triage",
          status: res.picks.length ? "ok" : "skipped",
          created_at: res.ranAt,
          output: res,
          error: null,
        };
        return [synthetic, ...(prev ?? [])].slice(0, 5);
      });
      toast.success(
        res.picks.length
          ? `Hunt Agent picked ${res.picks.length} job${res.picks.length === 1 ? "" : "s"} for today`
          : "Hunt Agent ran — nothing to triage",
        { description: res.message },
      );
      qc.invalidateQueries({ queryKey: ["hunt-activity"] });
      qc.invalidateQueries({ queryKey: ["saved-jobs"] });
    },
    onError: (e: Error) => toast.error(e.message || "Hunt Agent failed"),
  });

  const expireMut = useMutation({
    mutationFn: (id: string) => expireFn({ data: { savedJobId: id } }),
    onSuccess: (res: { missing?: boolean }, id) => {
      toast.success(res?.missing ? "Already removed from Saved" : "Marked expired");
      qc.setQueryData(["hunt-activity"], (prev: import("@/lib/agents/hunt.functions").AgentRunRow[] | undefined) => removePickFromRuns(prev, id));
      qc.invalidateQueries({ queryKey: ["saved-jobs"] });
      qc.invalidateQueries({ queryKey: ["hunt-activity"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const ignoreMut = useMutation({
    mutationFn: (id: string) => ignoreFn({ data: { savedJobId: id } }),
    onSuccess: (res: { missing?: boolean }, id) => {
      toast.success(res?.missing ? "Already removed from Saved" : "Ignored — won't suggest again");
      qc.setQueryData(["hunt-activity"], (prev: import("@/lib/agents/hunt.functions").AgentRunRow[] | undefined) => removePickFromRuns(prev, id));
      qc.invalidateQueries({ queryKey: ["saved-jobs"] });
      qc.invalidateQueries({ queryKey: ["hunt-activity"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });


  const handleDelete = (id: string, title: string) => {
    const snapshot = qc.getQueryData(["hunt-activity"]);
    qc.setQueryData(["hunt-activity"], (prev: import("@/lib/agents/hunt.functions").AgentRunRow[] | undefined) => removePickFromRuns(prev, id));
    undoableChange({
      message: "Saved job deleted",
      description: title,
      commit: async () => {
        const res = (await deleteFn({ data: { savedJobId: id } })) as { missing?: boolean };
        if (res?.missing) toast.message("Already removed from Saved");
      },
      revert: () => qc.setQueryData(["hunt-activity"], snapshot),
      onSettled: () => {
        qc.invalidateQueries({ queryKey: ["saved-jobs"] });
      },
    });
  };


  const latest = useMemo(() => {
    const first = runs?.[0];
    if (!first) return null;
    if (first.id === dismissedRunId) return null;
    const out = first.output as HuntResult | null;
    if (!out || !Array.isArray(out.picks)) return null;
    const picks = uniqueActiveHuntPicks(out.picks);
    return {
      row: first,
      result: {
        ...out,
        picks,
        message:
          picks.length > 0
            ? out.message
            : "No active saved jobs to triage. Expired or duplicate picks were removed.",
      },
    };
  }, [runs, dismissedRunId]);

  return (
    <section className="glass rounded-lg border p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h2 className="font-medium text-sm">Hunt Agent</h2>
          <Badge variant="secondary" className="text-[10px]">
            agentic
          </Badge>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            onClick={() => runMut.mutate()}
            disabled={runMut.isPending}
            className="h-8"
          >
            {runMut.isPending ? (
              <>
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                Running…
              </>
            ) : (
              "Run now"
            )}
          </Button>
          {latest && (
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              aria-label="Dismiss results"
              onClick={() => setDismissedRunId(latest.row.id)}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Triages your Saved jobs by priority, deadline, and past resume performance — picks the top 3
        to apply today with a next step for each.
      </p>

      {runMut.isPending ? (
        <div className="text-xs text-muted-foreground">Running hunt…</div>
      ) : !hasRunThisSession || !latest ? null : (

        <div className="space-y-2">
          <div className="text-[11px] text-muted-foreground">
            Last run {new Date(latest.row.created_at).toLocaleString()}
          </div>
          {latest.result.picks.length === 0 ? (
            <div className="text-xs text-muted-foreground">{latest.result.message}</div>
          ) : (
            latest.result.picks.map((p) => (
              <PickRow
                key={p.saved_job_id}
                pick={p}
                onApplied={(id) => navigate({ to: "/saved", search: { apply: id } })}
                onExpired={(id) => expireMut.mutate(id)}
                onIgnored={(id) => ignoreMut.mutate(id)}
                onDeleted={(id) => handleDelete(id, p.title)}
              />
            ))
          )}
        </div>
      )}
    </section>
  );
}
