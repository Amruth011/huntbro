import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { highestRecurring, MAX_OFFERS, MIN_OFFERS, newOffer, offerTotals } from "./offer-comparison";

describe("offer comparison", () => {
  test("supports two to three opportunities", () => {
    assert.equal(MIN_OFFERS, 2);
    assert.equal(MAX_OFFERS, 3);
  });
  test("annualizes monthly base but not annual bonus or one-time signing bonus", () => {
    assert.deepEqual(offerTotals({ ...newOffer("a"), period: "Monthly", base: "100000", bonus: "120000", signing: "50000" }), { annualBase: 1200000, recurring: 1320000, firstYear: 1370000 });
  });
  test("keeps annual whole-currency values unscaled", () => {
    assert.equal(offerTotals({ ...newOffer("a"), base: "2000000" })?.recurring, 2000000);
  });
  test("does not rank different currencies", () => {
    assert.deepEqual(highestRecurring([{ ...newOffer("a"), base: "100" }, { ...newOffer("b"), currency: "USD", base: "200" }]), []);
  });
  test("does not treat missing or invalid salary as zero", () => {
    for (const base of ["", "-1", "Infinity", "abc"]) assert.equal(offerTotals({ ...newOffer("a"), base }), null);
  });
  test("ranks recurring cash without including signing bonuses and preserves ties", () => {
    const offers = [{ ...newOffer("a"), base: "100", signing: "1000" }, { ...newOffer("b"), base: "150" }, { ...newOffer("c"), base: "150" }];
    assert.deepEqual(highestRecurring(offers), ["b", "c"]);
  });
});