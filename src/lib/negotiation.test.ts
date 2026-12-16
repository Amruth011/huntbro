import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { counterOffer, formatMoney, negotiationEmail, negotiationGreeting, negotiationMailto, negotiationSubject, raisePercent } from "./negotiation";

const base = { base: "1200000", currency: "INR", period: "Annual" as const };

describe("counter-offer figures", () => {
  test("raises the entered base by the chosen percentage", () => {
    assert.deepEqual(counterOffer(base, 10), { current: 1200000, target: 1320000, percent: 10, currency: "INR", period: "Annual" });
    assert.equal(counterOffer(base, 15)?.target, 1380000);
  });
  test("rounds to a quotable figure and keeps monthly pay monthly", () => {
    assert.equal(counterOffer({ ...base, base: "1234567" }, 10)?.target, 1358000);
    assert.deepEqual(counterOffer({ base: "45000", currency: "INR", period: "Monthly" }, 15), { current: 45000, target: 51800, percent: 15, currency: "INR", period: "Monthly" });
  });
  test("never invents a figure without a valid base or percentage", () => {
    for (const value of ["", " ", "0", "-5", "abc", "Infinity"]) assert.equal(counterOffer({ ...base, base: value }, 10), null);
    for (const pct of [0, -10, 101, 12.5, NaN]) assert.equal(counterOffer(base, pct), null);
  });
  test("accepts only whole percentages from 1 to 100", () => {
    assert.equal(raisePercent("15"), 15);
    assert.equal(raisePercent(100), 100);
    for (const value of ["", "0", "101", "7.5", "ten"]) assert.equal(raisePercent(value), null);
  });
});

describe("negotiation emails", () => {
  test("counter quotes the current and target base with the percentage", () => {
    const counter = counterOffer(base, 15);
    const text = negotiationEmail({ kind: "counter", company: "Acme", role: "Engineer", contactName: "Priya Sharma", counter, percent: 15 });
    assert.ok(text.startsWith("Hi Priya,\n\n"));
    assert.ok(text.includes("the Engineer offer at Acme"));
    assert.ok(text.includes(`${formatMoney(1200000, "INR")} per year`));
    assert.ok(text.includes(`${formatMoney(1380000, "INR")} per year (about 15% higher)`));
    assert.equal(text.includes("market data"), false);
    assert.equal(text.includes("also considering"), false);
  });
  test("without a base it asks for the percentage and quotes no amount", () => {
    const text = negotiationEmail({ kind: "counter", company: "Acme", role: "Engineer", counter: null, percent: 20 });
    assert.ok(text.startsWith("Hi,\n\n"));
    assert.ok(text.includes("raise the base by around 20%"));
    assert.equal(/\d{4,}/.test(text), false);
  });
  test("mentions a competing offer only in the counter", () => {
    const shared = { company: "Acme", role: "Engineer", otherCompany: "Globex", counter: null, percent: 10 };
    assert.ok(negotiationEmail({ ...shared, kind: "counter" }).includes("an offer from Globex"));
    for (const kind of ["extension", "bonus", "accept", "decline"] as const) assert.equal(negotiationEmail({ ...shared, kind }).includes("Globex"), false);
  });
  test("reads naturally when the role or company is blank", () => {
    const text = negotiationEmail({ kind: "accept", company: " ", role: "", counter: null, percent: 10 });
    assert.ok(text.includes("accept the offer at your company."));
    assert.equal(negotiationSubject("accept", "", ""), "Accepting the offer — Offer at your company");
  });
  test("greets by first name only when the saved name is a plain name", () => {
    assert.equal(negotiationGreeting("  Priya Sharma "), "Hi Priya,");
    assert.equal(negotiationGreeting("O'Neil"), "Hi O'Neil,");
    for (const name of [null, "", "priya@acme.com", "2nd contact", "+91 99999"]) assert.equal(negotiationGreeting(name), "Hi,");
  });
  test("email link encodes the draft and works with no address", () => {
    const link = negotiationMailto(null, "Offer discussion — Engineer at A&B", "Hi,\n\n100% & more");
    assert.ok(link.startsWith("mailto:?subject="));
    assert.ok(link.includes("A%26B"));
    assert.ok(link.includes("100%25%20%26%20more"));
    assert.ok(negotiationMailto(" p@acme.com ", "s", "b").startsWith("mailto:p%40acme.com?"));
  });
});
