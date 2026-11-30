import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { STALE_DAYS } from "@/lib/follow-up";
import { STALE_SNOOZE_DAYS } from "@/lib/stale-triage";
import { useBulkJobActions } from "@/lib/use-bulk-jobs";

type StaleJob = { id: string; role: string; company: string; status: string; days: number };

/** Review applications that went quiet: ticked ones become Ghosted, unticked ones wait 14 more days. */
export function StaleTriageDialog({
  open, onOpenChange, jobs, onKeepWaiting,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobs: StaleJob[];
  onKeepWaiting: (ids: string[]) => void;
}) {
  const { setStatus } = useBulkJobActions();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  // Everything starts ticked each time the dialog opens.
  useEffect(() => {
    if (open) setPicked(new Set(jobs.map((j) => j.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggle = (id: string, on: boolean) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
  const allOn = jobs.length > 0 && jobs.every((j) => picked.has(j.id));
  const ghostIds = jobs.filter((j) => picked.has(j.id)).map((j) => j.id);
  const waitIds = jobs.filter((j) => !picked.has(j.id)).map((j) => j.id);

  async function confirm() {
    setBusy(true);
    const ok = ghostIds.length === 0 ? true : await setStatus(ghostIds, "Ghosted");
    setBusy(false);
    if (!ok) return;
    if (waitIds.length) onKeepWaiting(waitIds);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Clean up quiet applications</DialogTitle>
          <DialogDescription>
            These have had no change for {STALE_DAYS}+ days. Many companies never send a rejection, so marking them Ghosted keeps your pipeline honest. Untick any you're still waiting on — we'll ask again in {STALE_SNOOZE_DAYS} days.
          </DialogDescription>
        </DialogHeader>

        <label className="flex items-center gap-2 border-b pb-2 text-xs font-medium text-muted-foreground">
          <Checkbox
            checked={allOn}
            onCheckedChange={(v) => setPicked(v === true ? new Set(jobs.map((j) => j.id)) : new Set())}
            aria-label="Select all quiet applications"
          />
          Select all ({jobs.length})
        </label>
        <ul className="max-h-[50vh] divide-y overflow-y-auto" aria-label="Quiet applications">
          {jobs.map((j) => (
            <li key={j.id}>
              <label className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2">
                <Checkbox
                  checked={picked.has(j.id)}
                  onCheckedChange={(v) => toggle(j.id, v === true)}
                  aria-label={`${j.role} at ${j.company}`}
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{j.role}</span>
                  <span className="block truncate text-xs text-muted-foreground">{j.company} · {j.status}</span>
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{j.days} days</span>
              </label>
            </li>
          ))}
        </ul>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Not now</Button>
          <Button onClick={() => void confirm()} disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {ghostIds.length > 0
              ? `Mark ${ghostIds.length} as Ghosted`
              : "Keep waiting on all"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
