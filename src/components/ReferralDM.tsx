import { useMemo, useState } from "react";
import { Send, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import type { Job } from "@/lib/jobs-shared";
import { referralDm, referralFollowUp, type DmTone } from "@/lib/referral-dm";
import { toast } from "sonner";

const TONES: { value: DmTone; label: string; hint: string }[] = [
  { value: "friendly", label: "Friendly", hint: "Warm and casual — best for people you've interacted with" },
  { value: "professional", label: "Professional", hint: "Polite and formal — best for senior hires or HR" },
  { value: "bold", label: "Bold", hint: "Direct and confident — best for cold DMs to hiring managers" },
];

export function ReferralDM({ jobs }: { jobs: Job[] }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [jobId, setJobId] = useState<string>("");
  const [tone, setTone] = useState<DmTone>("friendly");
  const [contact, setContact] = useState("");
  const [yourName, setYourName] = useState("");
  const [yourRole, setYourRole] = useState("");
  const [copied, setCopied] = useState<"dm" | "nudge" | null>(null);

  const applied = useMemo(() => jobs, [jobs]);
  const selected = applied.find((j) => j.id === jobId);
  const defaultName = user?.email ? user.email.split("@")[0] : "";
  const name = yourName.trim() || defaultName;

  const dm = useMemo(() => selected
    ? referralDm({
        company: selected.company,
        role: selected.role,
        yourName: name,
        yourRole,
        tone,
        jobUrl: selected.url,
      }, contact)
    : "", [selected, tone, contact, name, yourRole]);

  const nudge = selected ? referralFollowUp(selected.company, contact) : "";

  const copy = async (kind: "dm" | "nudge") => {
    const text = kind === "dm" ? dm : nudge;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      toast.success(kind === "dm" ? "Message copied" : "Follow-up copied");
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error("Couldn't copy — select the text manually");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline"><Send className="mr-2 h-4 w-4" />Referral DM</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="pr-6">
          <DialogTitle>Referral DM</DialogTitle>
          <DialogDescription>
            Referrals are the fastest way in. Pick an application, choose a tone, copy the message and send it to someone at that company.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Pick an application</Label>
              <Select value={jobId || undefined} onValueChange={setJobId}>
                <SelectTrigger aria-label="Application"><SelectValue placeholder="Choose application" /></SelectTrigger>
                <SelectContent>
                  {applied.length === 0 && <div className="px-3 py-2 text-xs text-muted-foreground">No applications yet — add a job first.</div>}
                  {applied.map((j) => (
                    <SelectItem key={j.id} value={j.id}>{j.role} · {j.company}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Tone</Label>
              <Select value={tone} onValueChange={(v) => setTone(v as DmTone)}>
                <SelectTrigger aria-label="Tone"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TONES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label} — {t.hint}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="dm-contact">Who are you DMing?</Label>
              <Input id="dm-contact" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Name (optional)" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="dm-name">Your name</Label>
              <Input id="dm-name" value={yourName} onChange={(e) => setYourName(e.target.value)} placeholder={defaultName} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="dm-role">You are a…</Label>
              <Input id="dm-role" value={yourRole} onChange={(e) => setYourRole(e.target.value)} placeholder="frontend developer" />
            </div>
          </div>

          {selected ? (
            <>
              <div className="grid gap-1.5">
                <Label>Message</Label>
                <Textarea rows={10} value={dm} readOnly className="font-mono text-xs" aria-label="Referral message" />
              </div>
              <Button onClick={() => copy("dm")}>
                {copied === "dm" ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
                {copied === "dm" ? "Copied" : "Copy message"}
              </Button>
              <div className="rounded-lg border border-dashed p-3">
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">No reply after a few days? Send this gentle nudge</div>
                <Textarea rows={3} value={nudge} readOnly className="font-mono text-xs" aria-label="Follow-up nudge" />
                <Button size="sm" variant="outline" className="mt-2" onClick={() => copy("nudge")}>
                  {copied === "nudge" ? <Check className="mr-2 h-3.5 w-3.5" /> : <Copy className="mr-2 h-3.5 w-3.5" />}
                  {copied === "nudge" ? "Copied" : "Copy follow-up"}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Pick an application above to draft the message.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
