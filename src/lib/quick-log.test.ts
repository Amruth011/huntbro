import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { KEEP_STAGE, stageChange } from "./quick-log";

describe("stage update while logging activity", () => {
  test("keeping the current stage changes nothing", () => {
    assert.equal(stageChange("Applied", KEEP_STAGE), null);
    assert.equal(stageChange("Applied", "Applied"), null);
  });

  test("choosing a different known stage moves the application", () => {
    assert.equal(stageChange("Applied", "Screening"), "Screening");
    assert.equal(stageChange("Screening", "Interview R1"), "Interview R1");
    assert.equal(stageChange(null, "Offer"), "Offer");
  });

  test("an unknown stage is never written", () => {
    assert.equal(stageChange("Applied", "Hired!!"), null);
  });
});
