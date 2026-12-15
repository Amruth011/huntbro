import { useState } from "react";
import { Copy, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { OfferDraft } from "@/lib/offer-comparison";
import {
  counterOffer, formatMoney, MAX_RAISE, NEGOTIATION_KINDS, NEGOTIATION_LABELS, negotiationEmail, negotiationMailto,
  negotiationSubject, RAISE_PRESETS, raisePercent, type NegotiationKind,
} from "@/lib/negotiation";

export type NegotiationContact = { id: string; name: string; email: string | null };
const NOBODY = "nobody";

/** Offer emails filled from the figures typed above. `contacts` are the saved people for the application `contactsJobId`. */
export function NegotiationScripts({ offers, contacts = [], contactsJobId }: { offers: OfferDraft[]; contacts?: NegotiationContact[]; contactsJobId?: string }) {
  const [idx, setIdx] = useState(0);
  const [kind, setKind] = useState<NegotiationKind>("counter");
  const [raise, setRaise] = useState("10");
  const [contactId, setContactId] = useState(NOBODY);
  const offer = offers[idx] ?? offers[0];
  const other = offers.find((o, i) => i !== idx && o.company.trim())?.company.trim() ?? "";
  const people = offer && contactsJobId && offer.jobId === contactsJobId ? contacts : [];
  const contact = people.find((p) => p.id === contactId);
  const percent = raisePercent(raise);
  const counter = offer && percent !== null ? counterOffer(offer, percent) : null;
  const company = offer?.company ?? "";
  const role = offer?.role ?? "";
  const text = negotiationEmail({ kind, company, role, otherCompany: other, contactName: contact?.name ?? null, counter, percent: percent ?? 10 });
  const mailto = negotiationMailto(contact?.email, negotiationSubject(kind, company, role), text);
  const per = offer?.period === "Monthly" ? "month" : "year";

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied");
    } catch {
      toast.error("Couldn't copy — select the text and copy it manually.");
    }
  }

  return (
    <section aria-labelledby="negotiation-title" className="mt-4 space-y-3 rounded-lg border p-3">
      <h3 id="negotiation-title" className="text-sm font-semibold">Negotiation emails</h3>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Offer to write about">
        {offers.map((o, i) => <Button key={o.id} size="sm" aria-pressed={i === idx} variant={i === idx ? "default" : "outline"} onClick={() => { setIdx(i); setContactId(NOBODY); }}>{o.company || `Offer ${i + 1}`}</Button>)}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Email type">
        {NEGOTIATION_KINDS.map((k) => <Button key={k} size="sm" aria-pressed={k === kind} variant={k === kind ? "secondary" : "ghost"} onClick={() => setKind(k)}>{NEGOTIATION_LABELS[k]}</Button>)}
      </div>
      {kind === "counter" && (
        <div className="space-y-2 rounded-md bg-muted/50 p-3">
          <div className="flex flex-wrap items-end gap-2">
            <div role="group" aria-label="Raise to ask for" className="flex flex-wrap gap-2">
              {RAISE_PRESETS.map((p) => <Button key={p} size="sm" aria-pressed={percent === p} variant={percent === p ? "default" : "outline"} onClick={() => setRaise(String(p))}>+{p}%</Button>)}
            </div>
            <div className="space-y-1">
              <Label htmlFor="negotiation-raise" className="text-xs">Custom %</Label>
              <Input id="negotiation-raise" type="number" inputMode="numeric" min={1} max={MAX_RAISE} step={1} value={raise} onChange={(event) => setRaise(event.target.value)} aria-invalid={percent === null} aria-describedby="negotiation-raise-note" className="h-9 w-24" />
            </div>
          </div>
          <p id="negotiation-raise-note" role="status" className="text-xs text-muted-foreground">
            {percent === null
              ? `Enter a whole number from 1 to ${MAX_RAISE}. The email uses 10% until then.`
              : counter
                ? `Asking for ${formatMoney(counter.target, counter.currency)} per ${per} — up from the ${formatMoney(counter.current, counter.currency)} base you entered.`
                : "Enter this offer's base salary above to put real figures in the email. Until then it asks for the percentage only."}
          </p>
        </div>
      )}
      {people.length > 0 && (
        <div className="space-y-1">
          <Label htmlFor="negotiation-contact" className="text-xs">Address it to</Label>
          <Select value={contact ? contact.id : NOBODY} onValueChange={setContactId}>
            <SelectTrigger id="negotiation-contact" className="w-full sm:w-72"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NOBODY}>No one in particular</SelectItem>
              {people.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}{p.email ? "" : " (no email saved)"}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
      <pre aria-label="Email draft" className="whitespace-pre-wrap break-words rounded-md bg-muted p-3 font-sans text-sm">{text}</pre>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => { void copy(); }}><Copy className="mr-1 h-4 w-4" />Copy</Button>
        <Button size="sm" variant="outline" asChild><a href={mailto}><Mail className="mr-1 h-4 w-4" />Open in email</a></Button>
        <p className="text-xs text-muted-foreground">Opens your own mail app{contact?.email ? ` addressed to ${contact.email}` : ""}. HuntBro sends nothing — review before sending.</p>
      </div>
    </section>
  );
}
