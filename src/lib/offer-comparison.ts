export const MIN_OFFERS = 2;
export const MAX_OFFERS = 3;

export type OfferDraft = {
  id: string;
  jobId: string;
  company: string;
  role: string;
  currency: string;
  period: "Annual" | "Monthly";
  base: string;
  bonus: string;
  signing: string;
  workMode: string;
  benefitsScore: number;
  benefits: string;
};

export function newOffer(id: string): OfferDraft {
  return { id, jobId: "", company: "", role: "", currency: "INR", period: "Annual", base: "", bonus: "", signing: "", workMode: "", benefitsScore: 5, benefits: "" };
}

function amount(value: string): number | null {
  if (!value.trim()) return null;
  const result = Number(value);
  return Number.isFinite(result) && result >= 0 ? result : null;
}

export function offerTotals(offer: OfferDraft) {
  const base = amount(offer.base);
  const bonus = offer.bonus.trim() ? amount(offer.bonus) : 0;
  const signing = offer.signing.trim() ? amount(offer.signing) : 0;
  if (base === null || bonus === null || signing === null) return null;
  const annualBase = base * (offer.period === "Monthly" ? 12 : 1);
  const recurring = annualBase + bonus;
  const firstYear = recurring + signing;
  if (![annualBase, recurring, firstYear].every(Number.isFinite)) return null;
  return { annualBase, recurring, firstYear };
}

export function highestRecurring(offers: OfferDraft[]): string[] {
  if (offers.length < MIN_OFFERS || new Set(offers.map((offer) => offer.currency)).size !== 1) return [];
  const totals = offers.map(offerTotals);
  if (totals.some((total) => total === null)) return [];
  const highest = Math.max(...totals.map((total) => total?.recurring ?? 0));
  return offers.filter((_, index) => totals[index]?.recurring === highest).map((offer) => offer.id);
}