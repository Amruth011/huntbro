import { test } from "node:test";
import { strict as assert } from "node:assert";
import { NO_RESUME, resumeGroup, resumePerformance } from "./resume-performance";

const resumes = [{ id: "r1", name: "Frontend v3" }, { id: "r2", name: "Backend" }, { id: "r3", name: "Backend" }];
const job = (status: string, resume_id: string | null, resume_version: string | null) => ({ status, resume_id, resume_version });

test("a linked saved resume is credited by name even with no typed version", () => {
  assert.deepEqual(resumeGroup(job("Applied", "r1", null), resumes), { key: "id:r1", name: "Frontend v3" });
  assert.deepEqual(resumeGroup(job("Applied", "r1", "old label"), resumes), { key: "id:r1", name: "Frontend v3" });
});

test("a typed version joins a saved resume only when one resume has that name", () => {
  assert.deepEqual(resumeGroup(job("Applied", null, " frontend V3 "), resumes), { key: "id:r1", name: "Frontend v3" });
  assert.deepEqual(resumeGroup(job("Applied", null, "Backend"), resumes), { key: "version:backend", name: "Backend" });
  assert.deepEqual(resumeGroup(job("Applied", "deleted", "Frontend v3"), resumes), { key: "version:frontend v3", name: "Frontend v3" });
  assert.equal(resumeGroup(job("Applied", null, "  "), resumes), null);
  assert.equal(resumeGroup(job("Applied", "deleted", null), resumes), null);
});

test("response rate and offers are counted per resume; unrecorded applications come last", () => {
  const rows = resumePerformance([
    job("Applied", "r1", null), job("Screening", "r1", null), job("Offer", null, "frontend v3"), job("Ghosted", "r1", null),
    job("Interview", null, "Custom"), job("Screening", null, null), job("Offer", null, null),
  ], resumes);
  assert.deepEqual(rows, [
    { key: "version:custom", name: "Custom", total: 1, rate: 100, offers: 0 },
    { key: "id:r1", name: "Frontend v3", total: 4, rate: 50, offers: 1 },
    { key: "none", name: NO_RESUME, total: 2, rate: 100, offers: 1 },
  ]);
  assert.deepEqual(resumePerformance([], resumes), []);
});
