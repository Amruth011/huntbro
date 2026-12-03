import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import { FOLLOW_UP_TONES, followUpDraft, followUpMailto, type FollowUpTone } from "@/lib/follow-up";

/** Pick a tone, edit the draft, then open it in email or copy it. Either way the follow-up is logged on the job's timeline. */
export function FollowUpDialog({
  job,
  open,
  onOpenChange,
  onSent,
}: {
  job: { id: string; company: string; role: string; days: number };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSent: () => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tone, setTone] = useState<FollowUpTone>(job.days >= 21 ? "decision" : "check-in");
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
        title: `Follow-up sent (${label.toLowerCase()})`,
        body: `${via === "email" ? `Opened in email${email.trim() ? ` to ${email.trim()}` : ""}` : "Copied to send"}\n\n${draft.body.trim()}`.slice(0, 2000),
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
          <DialogDescription className="truncate">{job.role} · {job.company} · no reply for {job.days} days</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div role="radiogroup" aria-label="Message style" className="grid gap-2 sm:grid-cols-3">
            {FOLLOW_UP_TONES.map((t) => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={tone === t.value}
                onClick={() => setTone(t.value)}
                className={cn(
                  "min-w-0 rounded-lg border px-3 py-2 text-left transition-colors",
                  tone === t.value ? "border-primary bg-primary/10" : "hover:border-primary/50",
                )}
              >
                <span className="block text-sm font-medium">{t.label}</span>
                <span className="block text-xs text-muted-foreground">{t.hint}</span>
              </button>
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
        <p className="text-xs text-muted-foreground">Either button adds the follow-up to this job's timeline and hides it from follow-ups for 7 days.</p>
      </DialogContent>
    </Dialog>
  );
}
