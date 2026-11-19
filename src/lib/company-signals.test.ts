import { test } from "node:test";
import { strict as assert } from "node:assert";
import { companySignals } from "./company-signals";

test("groups companies case-insensitively and skips posts without a company", () => {
  const r = companySignals([
    { company: "Acme", category: "win", content: "" },
    { company: "acme ", category: "interview", content: "" },
    { company: null, category: "vent", content: "ghosted" },
  ]);
  assert.equal(r.length, 1);
  assert.equal(r[0].posts, 2);
});

test("mostly vents or ghosting is high risk, mostly wins is low", () => {
  const r = companySignals([
    { company: "Bad", category: "vent", content: "ghosted after R2" },
    { company: "Bad", category: "general", content: "they ghost everyone" },
    { company: "Good", category: "win", content: "offer!" },
  ]);
  assert.equal(r.find((s) => s.company === "Bad")?.risk, "High");
  assert.equal(r.find((s) => s.company === "Good")?.risk, "Low");
});
