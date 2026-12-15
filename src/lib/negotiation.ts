/** Offer emails built only from figures and names the user entered; nothing is estimated or looked up. */
import { followUpMailto } from "./follow-up";
import type { OfferDraft } from "./offer-comparison";

export const NEGOTIATION_KINDS = ["counter", "extension", "bonus", "accept", "decline"] as const;
export type NegotiationKind = (typeof NEGOTIATION_KINDS)[number];
export const NEGOTIATION_LABELS: Record<NegotiationKind, string> = {
  counter: "Ask for more", extension: "More time", bonus: "Joining bonus", accept: "Accept", decline: "Decline politely",
};
export const RAISE_PRESETS = [10, 15, 20] as const;
export const MAX_RAISE = 100;

export type CounterOffer = { current: number; target: number; percent: number; currency: string; period: "Annual" | "Monthly" };

/** Whole percentages from 1 to 100; anything else is not a usable ask. */
export function raisePercent(value: string | number): number | null {
  const n = typeof value === "number" ? value : value.trim() ? Number(value) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= MAX_RAISE ? n : null;
}

/** The base the user typed, raised by a percentage and rounded to a figure people actually quote. */
export function counterOffer(offer: Pick<OfferDraft, "base" | "currency" | "period">, percent: number): CounterOffer | null {
  const pct = raisePercent(percent);
  const current = offer.base.trim() ? Number(offer.base) : NaN;
  if (pct === null || !Number.isFinite(current) || current <= 0) return null;
  const step = current >= 100_000 ? 1000 : current >= 10_000 ? 100 : 1;
  const target = Math.round((current * (100 + pct)) / (100 * step)) * step;
  if (!Number.isFinite(target) || target <= current) return null;
  return { current, target, percent: pct, currency: offer.currency, period: offer.period };
}

export function formatMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("en-IN")}`;
  }
}

/** "Hi Priya," from a saved contact name; a plain "Hi," when nobody is chosen. */
export function negotiationGreeting(contactName?: string | null): string {
  const first = (contactName ?? "").trim().split(/\s+/)[0] ?? "";
  return /^[\p{L}][\p{L}'.-]*$/u.test(first) ? `Hi ${first},` : "Hi,";
}

export type NegotiationInput = {
  kind: NegotiationKind;
  company: string;
  role: string;
  /** Another company with an offer on the table, mentioned only in the counter. */
  otherCompany?: string;
  contactName?: string | null;
  /** Null when no base pay was entered: the email then asks for a percentage without quoting figures. */
  counter: CounterOffer | null;
  percent: number;
};

export function negotiationEmail(input: NegotiationInput): string {
  const c = input.company.trim() || "your company";
  const r = input.role.trim();
  const offer = r ? `the ${r} offer at ${c}` : `the offer at ${c}`;
  const hi = negotiationGreeting(input.contactName);
  const other = input.otherCompany?.trim();
  const per = input.counter?.period === "Monthly" ? "per month" : "per year";
  const ask = input.counter
    ? `The current base is ${formatMoney(input.counter.current, input.counter.currency)} ${per}. Based on the scope of the role and market data, I'd like to ask whether there's flexibility to bring it to ${formatMoney(input.counter.target, input.counter.currency)} ${per} (about ${input.counter.percent}% higher).`
    : `Based on the scope of the role and market data, I'd like to ask whether there's flexibility to raise the base by around ${raisePercent(input.percent) ?? 10}%.`;
  switch (input.kind) {
    case "counter":
      return `${hi}\n\nThank you for ${offer} — I'm genuinely excited about the team. ${other ? `I'm also considering an offer from ${other}. ` : ""}${ask} If we can get there, I'm ready to sign.\n\nThanks,`;
    case "extension":
      return `${hi}\n\nThank you for ${offer}. I'm taking this decision seriously and would appreciate 3–5 additional business days to finalise. Could the deadline be extended?\n\nThanks,`;
    case "bonus":
      return `${hi}\n\nI understand the base for ${r ? `the ${r} role` : "the role"} at ${c} may be fixed. Would a one-time joining bonus or relocation support be possible to close the gap? That would make my decision easy.\n\nThanks,`;
    case "accept":
      return `${hi}\n\nI'm delighted to accept ${offer}. Please share the next steps and paperwork. Looking forward to starting!\n\nThanks,`;
    case "decline":
      return `${hi}\n\nThank you for ${offer} and for your time. After careful thought I've decided to go another way. I'd love to stay in touch for the future.\n\nBest,`;
  }
}

export function negotiationSubject(kind: NegotiationKind, company: string, role: string): string {
  const what = `${role.trim() || "Offer"} at ${company.trim() || "your company"}`;
  const lead: Record<NegotiationKind, string> = {
    counter: "Offer discussion", extension: "Offer timeline", bonus: "Offer discussion", accept: "Accepting the offer", decline: "Offer decision",
  };
  return `${lead[kind]} — ${what}`;
}

/** Opens the user's own mail app; nothing is sent by HuntBro. An empty address leaves "To" for the user to fill. */
export function negotiationMailto(to: string | null | undefined, subject: string, body: string): string {
  return followUpMailto(to ?? "", subject, body);
}
