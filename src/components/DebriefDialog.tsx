import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { applyDebrief, canSaveDebrief, debriefEventBody } from "@/lib/interview-debrief";
import { linkedInterview } from "@/lib/job-workflow";

// Interview notes live in the existing wins_vents table (kind "interview", content = JSON).
const db = supabase as unknown as { from: (t: string) => any };
type Row = { id: string; company: string | null; content: string };

const localNow = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

/** Right after an interview: save the questions asked and takeaways to this job's interview notes and timeline in one step. */
export function DebriefDialog({
  job,
  open,
  onOpenChange,
}: {
  job: { id: string; company: string; role: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [round, setRound] = useState("");
  const [when, setWhen] = useState(localNow);
  const [questions, setQuestions] = useState("");
  const [takeaways, setTakeaways] = useState("");
  const input = { round, questions, takeaways, date: when.slice(0, 10) };

  const reset = () => { setRound(""); setWhen(localNow()); setQuestions(""); setTakeaways(""); };

  const save = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Please sign in again to save the debrief.");
      const { data, error } = await db.from("wins_vents").select("*").eq("kind", "interview").eq("user_id", user.id);
      if (error) throw error;
      const existing = linkedInterview(job, (data ?? []) as Row[]);
      let saved: Record<string, unknown> | null = null;
      if (existing) {
        try {
          const value: unknown = JSON.parse(existing.content);
          if (value && typeof value === "object" && !Array.isArray(value)) saved = value as Record<string, unknown>;
        } catch { throw new Error("Couldn't read your saved interview notes. They have not been changed."); }
        if (!saved) throw new Error("Couldn't read your saved interview notes. They have not been changed.");
      }
      const { notes, added } = applyDebrief(saved, job, input);
      const content = JSON.stringify(notes);
      const write = existing
        ? await db.from("wins_vents").update({ content }).eq("id", existing.id).eq("user_id", user.id).select("id").single()
        : await db.from("wins_vents").insert({ user_id: user.id, kind: "interview", content, company: job.company }).select("id").single();
      if (write.error) throw write.error;
      const event = await supabase.from("job_events").insert({
        user_id: user.id,
        job_id: job.id,
        kind: "interview",
        title: round.trim(),
        body: debriefEventBody(input),
        occurred_at: new Date(when).toISOString(),
      });
      return { added, timelineFailed: !!event.error };
    },
    onSuccess: ({ added, timelineFailed }) => {
      qc.invalidateQueries({ queryKey: ["interview-prep"] });
      qc.invalidateQueries({ queryKey: ["job_events", job.id] });
      qc.invalidateQueries({ queryKey: ["job_events_all"] });
      const what = added > 0 ? `${added} new question${added === 1 ? "" : "s"} added to your interview notes` : "Debrief saved to your interview notes";
      if (timelineFailed) toast.warning(`${what}, but the timeline entry didn't save. Add it from the job page.`);
      else toast.success(what);
      reset();
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message || "Couldn't save the debrief. Try again."),
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { if (save.isPending) return; if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Debrief this round</DialogTitle>
          <DialogDescription className="break-words">{job.company} · {job.role}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (canSaveDebrief(input) && !save.isPending) save.mutate(); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="debrief-round">Which round?</Label>
              <Input id="debrief-round" autoFocus value={round} onChange={(e) => setRound(e.target.value)} placeholder="e.g. Technical round 1" maxLength={120} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="debrief-when">When</Label>
              <Input id="debrief-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="debrief-questions">Questions they asked</Label>
            <Textarea id="debrief-questions" rows={6} value={questions} onChange={(e) => setQuestions(e.target.value)} placeholder={"One question per line\ne.g. How would you cache this API?"} maxLength={4000} />
            <p className="text-xs text-muted-foreground">Added to your practice list. Questions you already saved aren't repeated.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="debrief-takeaways">What to remember (optional)</Label>
            <Textarea id="debrief-takeaways" rows={3} value={takeaways} onChange={(e) => setTakeaways(e.target.value)} placeholder="e.g. Struggled on caching; they care about testing" maxLength={1000} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={save.isPending} onClick={() => { reset(); onOpenChange(false); }}>Cancel</Button>
            <Button type="submit" disabled={!canSaveDebrief(input) || save.isPending}>{save.isPending ? "Saving…" : "Save debrief"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
