import { test, expect } from "bun:test";
import { mergeBookmarks, toggleBookmark } from "./feed-bookmarks";
test("device and account bookmarks merge without duplicates", () => {
  expect(mergeBookmarks(["a", "b"], ["b", "c"])).toEqual(["a", "b", "c"]);
});
test("missing or corrupt account data keeps device bookmarks", () => {
  expect(mergeBookmarks(["a"], undefined, "x", [1, null])).toEqual(["a"]);
});
test("toggle removes a saved post and adds an unsaved one", () => {
  expect(toggleBookmark(["a", "b"], "a")).toEqual(["b"]);
  expect(toggleBookmark(["b"], "a")).toEqual(["b", "a"]);
});
