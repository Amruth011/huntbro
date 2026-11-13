/** Merge bookmark id lists, keeping order and removing duplicates/invalid values. */
export function mergeBookmarks(...lists: unknown[]): string[] {
  const out: string[] = [];
  for (const l of lists) {
    if (!Array.isArray(l)) continue;
    for (const id of l) if (typeof id === "string" && id && !out.includes(id)) out.push(id);
  }
  return out.slice(-500);
}

export function toggleBookmark(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}
