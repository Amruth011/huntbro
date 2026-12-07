import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Mail, Phone, StickyNote, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { STATUSES } from "@/lib/jobs-shared";
import { KEEP_STAGE, stageChange } from "@/lib/quick-log";

const KINDS = [
  { value: "email", label: "Email", icon: Mail, placeholder: "e.g. Recruiter replied, asked for availability" },
  { value: "call", label: "Call", icon: Phone, placeholder: "e.g. 15-min screening call with recruiter" },
  { value: "interview", label: "Interview", icon: Users, placeholder: "e.g. Technical round 1" },
  { value: "note", label: "Note", icon: StickyNote, placeholder: "e.g. Salary range is 18–24 LPA" },
] as const;

const localNow = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export function QuickLogDialog({
  job,
  open,
  onOpenChange,
}: {
  job: { id: string; company: string; role: string; status?: string | null };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [kind, setKind] = useState<(typeof KINDS)[number]["value"]>("email");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [when, setWhen] = useState(localNow);
  const [stage, setStage] = useState(KEEP_STAGE);

  const reset = () => { setKind("email"); setTitle(""); setBody(""); setWhen(localNow()); setStage(KEEP_STAGE); };

  const save = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Please sign in again to log activity.");
      const { error } = await supabase.from("job_events").insert({
        user_id: user.id,
        job_id: job.id,
        kind,
        title: title.trim(),
        body: body.trim() || null,
        occurred_at: new Date(when).toISOString(),
      });
      if (error) throw error;
      // The activity is already saved; a failed stage change is reported, never hidden.
      const next = stageChange(job.status, stage);
      if (!next) return { moved: null, stageFailed: false };
      const update = await supabase.from("jobs").update({ status: next }).eq("id", job.id).eq("user_id", user.id);
      return { moved: update.error ? null : next, stageFailed: !!update.error };
    },
    onSuccess: ({ moved, stageFailed }) => {
      qc.invalidateQueries({ queryKey: ["job_events", job.id] });
      qc.invalidateQueries({ queryKey: ["job_events_all"] });
      if (moved) { qc.invalidateQueries({ queryKey: ["jobs"] }); qc.invalidateQueries({ queryKey: ["job"] }); }
      if (stageFailed) toast.warning(`Logged on ${job.company}'s timeline, but the stage didn't change. Update it from the job page.`);
      else toast.success(moved ? `Logged, and ${job.company} moved to ${moved}` : `Logged on ${job.company}'s timeline`);
      reset();
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message || "Couldn't save. Try again."),
  });

  const current = KINDS.find((k) => k.value === kind) ?? KINDS[0];

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Log activity</DialogTitle>
          <DialogDescription className="truncate">{job.company} · {job.role}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => { e.preventDefault(); if (title.trim() && !save.isPending) save.mutate(); }}
        >
          <div role="radiogroup" aria-label="Type of activity" className="grid grid-cols-4 gap-2">
            {KINDS.map((k) => {
              const Icon = k.icon;
              const active = k.value === kind;
              return (
                <button
                  key={k.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setKind(k.value)}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                    active ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-muted",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {k.label}
                </button>
              );
            })}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="quick-log-title">What happened?</Label>
            <Input id="quick-log-title" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={current.placeholder} maxLength={200} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="quick-log-when">When</Label>
            <Input id="quick-log-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="quick-log-body">Details (optional)</Label>
            <Textarea id="quick-log-body" rows={3} value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} />
          </div>
          {job.status != null && (
            <div className="space-y-1.5">
              <Label htmlFor="quick-log-stage">Stage after this (optional)</Label>
              <select id="quick-log-stage" value={stage} onChange={(e) => setStage(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring">
                <option value={KEEP_STAGE}>Keep as {job.status}</option>
                {STATUSES.filter((s) => s !== job.status).map((s) => <option key={s} value={s}>Move to {s}</option>)}
              </select>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!title.trim() || save.isPending}>{save.isPending ? "Saving…" : "Save to timeline"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
