import { useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { OfferDraft } from "@/lib/offer-comparison";

const SCRIPTS = {
  counter: (c: string, r: string, o: string) => `Hi,\n\nThank you for the ${r} offer at ${c} — I'm genuinely excited about the team. ${o ? `I'm also considering an offer from ${o}, and ` : ""}based on the scope of the role and market data, I'd like to ask whether there's flexibility to raise the base by around 10%. If we can get there, I'm ready to sign.\n\nThanks,`,
  extension: (c: string, r: string) => `Hi,\n\nThank you for the ${r} offer at ${c}. I'm taking this decision seriously and would appreciate 3–5 additional business days to finalise. Could the deadline be extended?\n\nThanks,`,
  bonus: (c: string, r: string) => `Hi,\n\nI understand the base for the ${r} role at ${c} may be fixed. Would a one-time joining bonus or relocation support be possible to close the gap? That would make my decision easy.\n\nThanks,`,
  accept: (c: string, r: string) => `Hi,\n\nI'm delighted to accept the ${r} offer at ${c}. Please share the next steps and paperwork. Looking forward to starting!\n\nThanks,`,
  decline: (c: string, r: string) => `Hi,\n\nThank you for the ${r} offer at ${c} and for your time. After careful thought I've decided to go another way. I'd love to stay in touch for the future.\n\nBest,`,
} as const;
const LABELS: Record<keyof typeof SCRIPTS, string> = { counter: "Ask for more", extension: "More time", bonus: "Joining bonus", accept: "Accept", decline: "Decline politely" };

export function NegotiationScripts({ offers }: { offers: OfferDraft[] }) {
  const [idx, setIdx] = useState(0);
  const [kind, setKind] = useState<keyof typeof SCRIPTS>("counter");
  const offer = offers[idx] ?? offers[0];
  const other = offers.find((o, i) => i !== idx && o.company.trim())?.company.trim() ?? "";
  const text = SCRIPTS[kind](offer?.company.trim() || "your company", offer?.role.trim() || "the", other);
  return (
    <section className="space-y-2 rounded-lg border p-3">
      <h3 className="text-sm font-semibold">Negotiation scripts</h3>
      <div className="flex flex-wrap gap-2">
        {offers.map((o, i) => <Button key={o.id} size="sm" variant={i === idx ? "default" : "outline"} onClick={() => setIdx(i)}>{o.company || `Offer ${i + 1}`}</Button>)}
      </div>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(SCRIPTS) as (keyof typeof SCRIPTS)[]).map((k) => <Button key={k} size="sm" variant={k === kind ? "secondary" : "ghost"} onClick={() => setKind(k)}>{LABELS[k]}</Button>)}
      </div>
      <pre className="whitespace-pre-wrap rounded-md bg-muted p-3 text-sm">{text}</pre>
      <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(text); toast.success("Copied"); }}><Copy className="mr-1 h-4 w-4" />Copy</Button>
    </section>
  );
}
