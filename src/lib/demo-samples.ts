import { newOffer, type OfferDraft } from "./offer-comparison";

export const SAMPLE_JD = "Frontend engineer: React, TypeScript, JavaScript, HTML, CSS, REST APIs, Git, unit testing, accessibility, system design, CI/CD, Node.js and SQL.";
export const SAMPLE_RESUME = "Frontend engineer building accessible React interfaces with TypeScript, JavaScript, HTML and CSS. Integrated REST APIs using Node.js and SQL. Used Git and CI/CD for releases.";
export function sampleOffers(): OfferDraft[] {
  return [
    { ...newOffer("1"), company: "Sample · Northstar", role: "Frontend Engineer", currency: "INR", base: "1200000", bonus: "100000", signing: "50000", workMode: "Hybrid", benefits: "Health insurance; two office days per week" },
    { ...newOffer("2"), company: "Sample · Brightpath", role: "Frontend Engineer", currency: "INR", base: "1300000", bonus: "0", signing: "0", workMode: "Remote", benefits: "Remote; learning allowance" },
  ];
}