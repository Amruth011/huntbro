import { useEffect, useState } from "react";

const DRAFT_KEY = "huntbro_offer_comparator_drafts";
import { ArrowLeftRight, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { NegotiationScripts } from "@/components/NegotiationScripts";
import { WORK_MODES, type Job } from "@/lib/jobs-shared";
import { highestRecurring, MAX_OFFERS, MIN_OFFERS, newOffer, offerTotals, type OfferDraft } from "@/lib/offer-comparison";
import { confirmedRecordedBase, offerFromJob } from "@/lib/job-workflow";
import { sampleOffers } from "@/lib/demo-samples";

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString()}`;
  }
}

export function OfferComparator({ jobs, initialJobId, controlledOpen, onOpenChange, demo = false }: { jobs: Job[]; initialJobId?: string; controlledOpen?: boolean; onOpenChange?: (open: boolean) => void; demo?: boolean }) {
  const initialJob = jobs.find((job) => job.id === initialJobId);
  const freshOffers = () => [initialJob ? offerFromJob("1", initialJob) : newOffer("1"), newOffer("2")];
  const draftKey = initialJob ? `${DRAFT_KEY}:${initialJob.user_id}:${initialJob.id}` : DRAFT_KEY;
  const [offers, setOffers] = useState<OfferDraft[]>(freshOffers);
  const [localOpen, setLocalOpen] = useState(false);
  const open = controlledOpen ?? localOpen;
  const setOpen = (value: boolean) => { setLocalOpen(value); onOpenChange?.(value); };
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (demo) return;
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey) || "null");
      if (Array.isArray(saved) && saved.length >= MIN_OFFERS && saved.length <= MAX_OFFERS) setOffers(saved);
    } catch { /* ignore */ }
    setLoaded(true);
  }, [draftKey, demo]);
  useEffect(() => {
    if (loaded && !demo) { try { localStorage.setItem(draftKey, JSON.stringify(offers)); } catch { /* Storage may be unavailable. */ } }
  }, [offers, loaded, draftKey, demo]);
  const winners = highestRecurring(offers);
  const mixedCurrencies = new Set(offers.map((offer) => offer.currency)).size > 1;
  const sortedJobs = [...jobs].sort((a, b) => Number(b.status === "Offer") - Number(a.status === "Offer"));

  function patch(id: string, updates: Partial<OfferDraft>) {
    setOffers((current) => current.map((offer) => offer.id === id ? { ...offer, ...updates } : offer));
  }

  function selectJob(id: string, jobId: string) {
    const job = jobs.find((item) => item.id === jobId);
    if (!job) {
      patch(id, { ...newOffer(id) });
      return;
    }
    patch(id, offerFromJob(id, job));
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline"><ArrowLeftRight className="mr-2 h-4 w-4" />{initialJob ? "Review & negotiate offer" : "Compare offers"}</Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-5xl flex-col overflow-hidden p-4 sm:p-6">
        <DialogHeader className="pr-6">
          <DialogTitle>Offer &amp; CTC comparison</DialogTitle>
          <DialogDescription>Annual cash before tax. Variable bonuses are not guaranteed; equity and employer contributions are excluded.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <p className="text-xs text-muted-foreground">{demo ? "Sample playground · changes are not saved" : "Draft auto-saved on this device · not saved to your account"}</p>
          <div className="flex flex-wrap gap-2">
          {demo && <Button variant="outline" size="sm" onClick={() => setOffers(sampleOffers())}>Load sample offers</Button>}
          <Button variant="ghost" size="sm" onClick={() => setOffers(freshOffers())}>Reset</Button>
          <Button variant="outline" size="sm" disabled={offers.length >= MAX_OFFERS} onClick={() => setOffers((current) => [...current, newOffer(crypto.randomUUID())])}>
            <Plus className="mr-1 h-4 w-4" />Add offer
          </Button>
          </div>
        </div>
        {mixedCurrencies && <p role="status" className="text-sm text-muted-foreground">Different currencies: totals are shown separately, with no exchange-rate conversion or ranking.</p>}
        <div className="min-h-0 overflow-y-auto">
          <div className={`grid gap-4 ${offers.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
            {offers.map((offer, index) => {
              const total = offerTotals(offer);
              const job = jobs.find((item) => item.id === offer.jobId);
              const field = (key: "company" | "role" | "base" | "bonus" | "signing", label: string, numeric = false) => (
                <div className="space-y-1.5">
                  <Label htmlFor={`${offer.id}-${key}`}>{label}</Label>
                  <Input id={`${offer.id}-${key}`} type={numeric ? "number" : "text"} min={numeric ? 0 : undefined} step={numeric ? "any" : undefined} value={offer[key]} placeholder={numeric ? (key === "base" ? "e.g. 1200000" : "0") : undefined} onChange={(event) => patch(offer.id, { [key]: event.target.value })} />
                </div>
              );
              return (
                <section key={offer.id} aria-label={`Offer ${index + 1}`} className="min-w-0 space-y-4 rounded-lg border bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold">Offer {index + 1}</h3>
                    <Button size="icon" variant="ghost" title="Remove offer" aria-label={`Remove offer ${index + 1}`} disabled={offers.length <= MIN_OFFERS} onClick={() => setOffers((current) => current.filter((item) => item.id !== offer.id))}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                  <Select value={offer.jobId || "manual"} onValueChange={(value) => selectJob(offer.id, value)}>
                    <SelectTrigger aria-label={`Application for offer ${index + 1}`}><SelectValue placeholder="Choose application" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="manual">Enter manually</SelectItem>
                      {sortedJobs.map((item) => <SelectItem key={item.id} value={item.id}>{item.company} · {item.role}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  {field("company", "Company")}
                  {field("role", "Role")}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5"><Label>Currency</Label><Select value={offer.currency} onValueChange={(currency) => patch(offer.id, { currency })}><SelectTrigger aria-label={`Currency for offer ${index + 1}`}><SelectValue /></SelectTrigger><SelectContent>{Array.from(new Set(["INR", "USD", "EUR", "GBP", "CAD", "AUD", "SGD", "AED", offer.currency])).map((currency) => <SelectItem key={currency} value={currency}>{currency}</SelectItem>)}</SelectContent></Select></div>
                    <div className="space-y-1.5"><Label>Base period</Label><Select value={offer.period} onValueChange={(period) => patch(offer.id, { period: period === "Monthly" ? "Monthly" : "Annual" })}><SelectTrigger aria-label={`Base period for offer ${index + 1}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Annual">Annual</SelectItem><SelectItem value="Monthly">Monthly</SelectItem></SelectContent></Select></div>
                  </div>
                  {job?.offered_ctc != null && <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Recorded package: {money(job.offered_ctc, job.ctc_currency || "INR")}{job.offered_ctc_max != null ? `–${money(job.offered_ctc_max, job.ctc_currency || "INR")}` : ""} · {job.ctc_period || "Annual"}. A package may include bonuses and benefits; it is not necessarily base pay.</p>
                    {confirmedRecordedBase(job, true) && <Button size="sm" variant="outline" className="h-auto whitespace-normal text-left" onClick={() => {
                      if (!window.confirm("Is this recorded package entirely guaranteed base salary, excluding bonuses, equity and benefits? Confirming replaces this offer's base, currency and pay period.")) return;
                      const base = confirmedRecordedBase(job, true);
                      if (base) patch(offer.id, base);
                    }}>Use package as base — confirm first</Button>}
                  </div>}
                  {field("base", `Base salary (${offer.currency}, ${offer.period.toLowerCase()})`, true)}
                  {field("bonus", "Variable / bonus (annual)", true)}
                  {field("signing", "Signing bonus (one-time)", true)}
                  <div className="space-y-1.5"><Label>Work arrangement</Label><Select value={offer.workMode || "unspecified"} onValueChange={(workMode) => patch(offer.id, { workMode: workMode === "unspecified" ? "" : workMode })}><SelectTrigger aria-label={`Work arrangement for offer ${index + 1}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unspecified">Not specified</SelectItem>{WORK_MODES.map((mode) => <SelectItem key={mode} value={mode}>{mode}</SelectItem>)}</SelectContent></Select></div>
                  <div className="space-y-3"><Label htmlFor={`${offer.id}-score`}>Benefits fit · {offer.benefitsScore}/10</Label><Slider id={`${offer.id}-score`} aria-label={`Benefits fit for offer ${index + 1}`} min={0} max={10} step={1} value={[offer.benefitsScore]} onValueChange={([benefitsScore]) => patch(offer.id, { benefitsScore })} /></div>
                  <div className="space-y-1.5"><Label htmlFor={`${offer.id}-benefits`}>Benefits &amp; trade-offs</Label><Textarea id={`${offer.id}-benefits`} value={offer.benefits} placeholder="Insurance, leave, commute, growth…" onChange={(event) => patch(offer.id, { benefits: event.target.value })} rows={2} /></div>
                  <div className="space-y-2 border-t pt-4">
                    {total ? <>
                      <p className="text-xs font-medium text-muted-foreground">Annual recurring cash</p>
                      <p className="break-words text-xl font-semibold tabular-nums">{money(total.recurring, offer.currency)}</p>
                      <p className="text-sm text-muted-foreground">First year: {money(total.firstYear, offer.currency)}</p>
                      {winners.includes(offer.id) && <p className="text-xs font-semibold text-primary">{winners.length > 1 ? "Joint highest recurring cash" : "Highest recurring cash"}</p>}
                    </> : <p className="text-sm text-muted-foreground">Enter a valid base salary and non-negative bonuses to see totals.</p>}
                  </div>
                </section>
              );
            })}
          </div>
          <NegotiationScripts offers={offers} jobs={demo ? [] : jobs} />
        </div>
        <div className="flex justify-end border-t pt-3"><Button variant="outline" onClick={() => setOffers(freshOffers())}>Reset comparison</Button></div>
      </DialogContent>
    </Dialog>
  );
}