import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mergeBookmarks, toggleBookmark } from "./feed-bookmarks";
test("device and account bookmarks merge without duplicates", () => {
  assert.deepEqual(mergeBookmarks(["a", "b"], ["b", "c"]), ["a", "b", "c"]);
});
test("missing or corrupt account data keeps device bookmarks", () => {
  assert.deepEqual(mergeBookmarks(["a"], undefined, "x", [1, null]), ["a"]);
});
test("toggle removes a saved post and adds an unsaved one", () => {
  assert.deepEqual(toggleBookmark(["a", "b"], "a"), ["b"]);
  assert.deepEqual(toggleBookmark(["b"], "a"), ["b", "a"]);
});
