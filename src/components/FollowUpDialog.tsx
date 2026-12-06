import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Mail } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { markRoutine } from "@/lib/daily-routine";
import { FOLLOW_UP_SNOOZE_EVENT, FOLLOW_UP_SNOOZE_KEY, FOLLOW_UP_TONES, WAITING_STATUSES, defaultFollowUpTone, followUpDraft, followUpMailto, quietDays, snoozeFollowUp, type FollowUpTone } from "@/lib/follow-up";

/** Pick a tone, edit the draft, then open it in email or copy it. Either way the follow-up is logged on the job's timeline. */
export function FollowUpDialog({
  job,
  open,
  onOpenChange,
  onSent,
}: {
  job: { id: string; company: string; role: string; days: number; status?: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSent: () => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tone, setTone] = useState<FollowUpTone>(() => defaultFollowUpTone(job.status, job.days));
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [draft, setDraft] = useState(() => followUpDraft(tone, job.role, job.company, job.days));

  useEffect(() => { setDraft(followUpDraft(tone, job.role, job.company, job.days, contact)); }, [tone, contact, job.role, job.company, job.days]);

  const log = useMutation({
    mutationFn: async (via: "email" | "copy") => {
      if (!user) throw new Error("Please sign in again to log the follow-up.");
      const label = FOLLOW_UP_TONES.find((t) => t.value === tone)?.label ?? "Follow-up";
      const { error } = await supabase.from("job_events").insert({
        user_id: user.id,
        job_id: job.id,
        kind: "email",
        title: `Follow-up ${via === "email" ? "opened in email" : "copied"} (${label.toLowerCase()})`,
        body: `${via === "email" ? `Opened in email${email.trim() ? ` to ${email.trim()}` : ""}` : "Copied to send"} — delivery not confirmed\n\nSubject: ${draft.subject.trim()}\n\n${draft.body.trim()}`.slice(0, 2400),
        occurred_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["job_events", job.id] });
      qc.invalidateQueries({ queryKey: ["job_events_all"] });
      onSent();
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message || "Couldn't log the follow-up. Try again."),
  });

  function openEmail() {
    window.location.href = followUpMailto(email, draft.subject, draft.body);
    log.mutate("email");
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${draft.body}`);
      log.mutate("copy");
    } catch {
      toast.error("Couldn't copy — your browser blocked clipboard access");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Write a follow-up</DialogTitle>
          <DialogDescription className="break-words">{job.role} · {job.company}{WAITING_STATUSES.has(job.status ?? "Applied") ? ` · quiet for ${job.days} days` : ""}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div role="radiogroup" aria-label="Message style" className="grid gap-2 sm:grid-cols-2">
            {FOLLOW_UP_TONES.map((t) => (
              <Button
                key={t.value}
                type="button"
                variant="outline"
                role="radio"
                aria-checked={tone === t.value}
                onClick={() => setTone(t.value)}
                className={cn(
                  "h-auto min-w-0 flex-col items-start whitespace-normal rounded-lg border px-3 py-2 text-left transition-colors",
                  tone === t.value ? "border-primary bg-primary/10" : "hover:border-primary/50",
                )}
              >
                <span className="block text-sm font-medium">{t.label}</span>
                <span className="block text-xs text-muted-foreground">{t.hint}</span>
              </Button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="fu-contact">Contact name (optional)</Label>
              <Input id="fu-contact" value={contact} maxLength={80} onChange={(e) => setContact(e.target.value)} placeholder="e.g. Priya" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fu-email">Their email (optional)</Label>
              <Input id="fu-email" type="email" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} placeholder="recruiter@company.com" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fu-subject">Subject</Label>
            <Input id="fu-subject" value={draft.subject} maxLength={200} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fu-body">Message</Label>
            <Textarea id="fu-body" rows={9} value={draft.body} maxLength={2000} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
            {draft.body.includes("[add one") && (
              <p className="text-xs text-muted-foreground">Replace the part in [brackets] with something real you've done.</p>
            )}
          </div>
        </div>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" disabled={log.isPending} onClick={() => void copy()}><Copy className="mr-1 h-4 w-4" />Copy</Button>
          <Button disabled={log.isPending} onClick={openEmail}><Mail className="mr-1 h-4 w-4" />Open in email</Button>
        </DialogFooter>
        <p className="text-xs text-muted-foreground">Delivery isn't confirmed. The draft is recorded and reminders pause for 7 days.</p>
      </DialogContent>
    </Dialog>
  );
}

/** The same follow-up writer for any application, opened from a job's menu or page. Looks up how long the job has been quiet first. */
export function JobFollowUpDialog({
  job,
  open,
  onOpenChange,
}: {
  job: { id: string; company: string; role: string; status: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const dates = useQuery({
    queryKey: ["job-quiet-days", user?.id, job.id],
    enabled: open && !!user,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select("applied_date,updated_at,created_at").eq("id", job.id).single();
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    if (open && dates.isError) { toast.error("Couldn't open the follow-up for this job. Try again."); onOpenChange(false); }
  }, [open, dates.isError, onOpenChange]);

  if (!open) return null;
  if (!dates.data) return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Write a follow-up</DialogTitle><DialogDescription>Loading this application…</DialogDescription></DialogHeader>
      </DialogContent>
    </Dialog>
  );
  const days = Math.max(0, quietDays(dates.data));
  return (
    <FollowUpDialog
      key={job.id}
      job={{ ...job, days }}
      open
      onOpenChange={onOpenChange}
      onSent={() => {
        let saved: Record<string, number> = {};
        try { saved = JSON.parse(localStorage.getItem(FOLLOW_UP_SNOOZE_KEY) || "{}"); } catch { /* start fresh */ }
        localStorage.setItem(FOLLOW_UP_SNOOZE_KEY, JSON.stringify(snoozeFollowUp(saved, job.id)));
        window.dispatchEvent(new Event(FOLLOW_UP_SNOOZE_EVENT));
        markRoutine("followup");
        toast.success(`Follow-up recorded on ${job.company}'s timeline`);
      }}
    />
  );
}
