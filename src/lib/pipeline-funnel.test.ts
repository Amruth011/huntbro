import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { pipelineFunnel } from "./pipeline-funnel";

describe("pipelineFunnel", () => {
  test("offer counts toward screening and interview stages", () => {
    const f = pipelineFunnel([{ status: "Offer" }, { status: "Applied" }]);
    assert.deepEqual([f.applied, f.screening, f.interview, f.offer], [2, 1, 1, 1]);
  });
  test("ghost rate is ghosted share of applications", () => {
    const f = pipelineFunnel([{ status: "Ghosted" }, { status: "Ghosted" }, { status: "Applied" }, { status: "Screening" }]);
    assert.equal(f.ghostRate, 50);
  });
  test("empty pipeline has 0% ghost rate", () => {
    assert.equal(pipelineFunnel([]).ghostRate, 0);
  });
});
