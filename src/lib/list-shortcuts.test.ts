import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { moveCursor, shortcutFor } from "./list-shortcuts";

describe("dashboard keyboard shortcuts", () => {
  test("letter keys map to list actions, with or without Shift", () => {
    assert.equal(shortcutFor({ key: "j" }), "next");
    assert.equal(shortcutFor({ key: "K" }), "prev");
    assert.equal(shortcutFor({ key: "x" }), "toggle");
    assert.equal(shortcutFor({ key: "l" }), "log");
    assert.equal(shortcutFor({ key: "b" }), "briefing");
    assert.equal(shortcutFor({ key: "/" }), "search");
    assert.equal(shortcutFor({ key: "?" }), "help");
    assert.equal(shortcutFor({ key: "Enter" }), "open");
    assert.equal(shortcutFor({ key: "q" }), null);
  });

  test("f and F open follow-up; modifier combinations keep their own meaning", () => {
    assert.equal(shortcutFor({ key: "f" }), "followup");
    assert.equal(shortcutFor({ key: "F" }), "followup");
    assert.equal(shortcutFor({ key: "f", ctrlKey: true }), null);
    assert.equal(shortcutFor({ key: "f", metaKey: true }), null);
    assert.equal(shortcutFor({ key: "f", altKey: true }), null);
  });

  test("d and D open the interview debrief; modifier combinations keep their own meaning", () => {
    assert.equal(shortcutFor({ key: "d" }), "debrief");
    assert.equal(shortcutFor({ key: "D" }), "debrief");
    assert.equal(shortcutFor({ key: "d", ctrlKey: true }), null);
    assert.equal(shortcutFor({ key: "d", metaKey: true }), null);
  });

  test("Ctrl, ⌘ and Alt combos never trigger list actions", () => {
    assert.equal(shortcutFor({ key: "k", metaKey: true }), null);
    assert.equal(shortcutFor({ key: "k", ctrlKey: true }), null);
    assert.equal(shortcutFor({ key: "j", altKey: true }), null);
  });

  test("cursor starts at the first row, moves one step and stops at the ends", () => {
    const ids = ["a", "b", "c"];
    assert.equal(moveCursor(ids, null, 1), "a");
    assert.equal(moveCursor(ids, null, -1), "c");
    assert.equal(moveCursor(ids, "a", 1), "b");
    assert.equal(moveCursor(ids, "c", 1), "c");
    assert.equal(moveCursor(ids, "a", -1), "a");
  });

  test("cursor restarts when its row is filtered out, and is empty for an empty list", () => {
    assert.equal(moveCursor(["a", "b"], "gone", 1), "a");
    assert.equal(moveCursor([], "a", 1), null);
  });
});
