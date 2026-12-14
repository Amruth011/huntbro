import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readRoutine, routineJump, toggleTask } from "./daily-routine";
describe("daily routine", () => {
  test("resets on a new day", () => {
    assert.deepEqual(readRoutine(JSON.stringify({ day: "2026-11-14", done: ["practice"] }), "2026-11-15"), []);
  });
  test("keeps today's progress", () => {
    assert.deepEqual(readRoutine(JSON.stringify({ day: "2026-11-15", done: ["practice"] }), "2026-11-15"), ["practice"]);
  });
  test("toggles without duplicates", () => {
    assert.deepEqual(toggleTask(["practice"], "practice", true), ["practice"]);
    assert.deepEqual(toggleTask(["practice"], "practice"), []);
  });
  test("each step jumps to where it gets done", () => {
    assert.deepEqual(routineJump("followup", 2), { kind: "followups" });
    assert.deepEqual(routineJump("followup", 0), { kind: "idle", message: "No follow-ups are due today" });
    assert.deepEqual(routineJump("practice", 0), { kind: "link", to: "/interview-prep" });
    assert.deepEqual(routineJump("pipeline", 5), { kind: "link", to: "/jobs/new" });
  });
});
