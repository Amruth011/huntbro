import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { outreachContact, outreachDraft, OUTREACH_KINDS, type OutreachKind } from "@/lib/outreach-draft";
import type { Job } from "@/lib/jobs-shared";

export function JobOutreach({ job, onClose }: { job: Job; onClose: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [kind, setKind] = useState<OutreachKind>("cold");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [contribution, setContribution] = useState("");
  const [channel, setChannel] = useState("LinkedIn");
  const [edited, setEdited] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const draft = outreachDraft(job, kind, contact, contribution);
  const message = edited ?? draft.message;
  const save = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sign in to save this contact");
      if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new Error("Enter a valid email or leave it blank");
      const { error } = await supabase.from("outreach_targets").insert(outreachContact(job, user.id, contact, email, message));
      if (error) throw error;
    },
    onSuccess: () => { setSaved(true); void qc.invalidateQueries({ queryKey: ["outreach_targets"] }); toast.success("Contact saved — message has not been sent"); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Couldn't save. Try again."),
  });
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
      <DialogHeader className="pr-6"><DialogTitle>Reach out / Follow-up</DialogTitle><DialogDescription className="break-words">{job.company} · {job.role}</DialogDescription></DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1"><Label>Message type</Label><Select value={kind} onValueChange={(value) => { const next = OUTREACH_KINDS.find((item) => item.value === value); if (next) { setKind(next.value); setEdited(null); } }}><SelectTrigger aria-label="Message type"><SelectValue /></SelectTrigger><SelectContent>{OUTREACH_KINDS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label>Channel</Label><Select value={channel} onValueChange={setChannel}><SelectTrigger aria-label="Outreach channel"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="LinkedIn">LinkedIn</SelectItem><SelectItem value="Email">Email</SelectItem></SelectContent></Select></div>
        <div className="space-y-1"><Label htmlFor="reach-contact">Contact name (optional)</Label><Input id="reach-contact" value={contact} maxLength={100} onChange={(e) => { setContact(e.target.value); setEdited(null); }} /></div>
        <div className="space-y-1"><Label htmlFor="reach-email">Contact email (optional)</Label><Input id="reach-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      </div>
      <div className="space-y-1"><Label htmlFor="reach-proof">Your relevant experience / portfolio (optional)</Label><Textarea id="reach-proof" rows={2} maxLength={1000} value={contribution} onChange={(e) => { setContribution(e.target.value); setEdited(null); }} /></div>
      {channel === "Email" && <div className="space-y-1"><Label htmlFor="reach-subject">Subject</Label><Input id="reach-subject" readOnly value={draft.subject} /></div>}
      <div className="space-y-1"><Label htmlFor="reach-message">Message</Label><Textarea id="reach-message" rows={8} value={message} maxLength={5000} onChange={(e) => setEdited(e.target.value)} /></div>
      <p className="text-xs text-muted-foreground">Timing is a suggestion, not an automatic reminder. Review before sending; copying does not mark this as sent.</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(channel === "Email" ? `Subject: ${draft.subject}\n\n${message}` : message); toast.success("Message copied"); } catch { toast.error("Couldn't copy. Select the message and copy it manually."); } }}><Copy className="mr-2 h-4 w-4" />Copy message</Button>
        <Button disabled={save.isPending || saved || !message.trim()} onClick={() => save.mutate()}><Save className="mr-2 h-4 w-4" />{saved ? "Contact saved" : save.isPending ? "Saving…" : "Save contact"}</Button>
        {saved && <Button variant="outline" asChild><Link to="/outreach" search={{}} onClick={onClose}>View outreach</Link></Button>}
      </div>
    </DialogContent>
  </Dialog>;
}