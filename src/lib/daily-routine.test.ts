import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readRoutine, toggleTask } from "./daily-routine";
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
});
