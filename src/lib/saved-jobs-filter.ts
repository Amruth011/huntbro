/** Search and "what needs me" views for the Saved jobs page. Pure helpers so the page and the dashboard agree. */
export type SavedFilterItem = {
  title: string;
  company?: string | null;
  url?: string | null;
  notes?: string | null;
  reminder_at?: string | null;
  deadline_at?: string | null;
  priority?: string | null;
  status?: string | null;
};

export const SAVED_VIEWS = [
  { value: "all", label: "All" },
  { value: "due", label: "Due now" },
  { value: "high", label: "High priority" },
  { value: "expired", label: "Expired" },
] as const;
export type SavedView = (typeof SAVED_VIEWS)[number]["value"];

export function toSavedView(value: unknown): SavedView {
  return SAVED_VIEWS.find((v) => v.value === value)?.value ?? "all";
}

const passed = (iso: string | null | undefined, now: Date) => {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return !Number.isNaN(t) && t <= now.getTime();
};
const isSaved = (item: SavedFilterItem) => (item.status ?? "Saved") === "Saved";

export const reminderDue = (item: SavedFilterItem, now: Date) => isSaved(item) && passed(item.reminder_at, now);
export const deadlinePassed = (item: SavedFilterItem, now: Date) => isSaved(item) && passed(item.deadline_at, now);

/** Same rule the dashboard counts: still Saved, and its reminder or deadline time has arrived. */
export const isSavedDue = (item: SavedFilterItem, now: Date) => reminderDue(item, now) || deadlinePassed(item, now);

/** Every typed word must appear somewhere in the title, company, link or notes. */
export function matchesSavedSearch(item: SavedFilterItem, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = [item.title, item.company, item.url, item.notes].filter((v): v is string => !!v).join(" \n ").toLowerCase();
  return words.every((w) => hay.includes(w));
}

export function inSavedView(item: SavedFilterItem, view: SavedView, now: Date): boolean {
  if (view === "due") return isSavedDue(item, now);
  if (view === "high") return isSaved(item) && item.priority === "High";
  if (view === "expired") return item.status === "Expired";
  return true;
}

export function filterSaved<T extends SavedFilterItem>(items: T[], opts: { query: string; view: SavedView }, now: Date): T[] {
  return items.filter((i) => inSavedView(i, opts.view, now) && matchesSavedSearch(i, opts.query));
}

export function savedViewCounts(items: SavedFilterItem[], now: Date): Record<SavedView, number> {
  const counts: Record<SavedView, number> = { all: 0, due: 0, high: 0, expired: 0 };
  for (const item of items) for (const v of SAVED_VIEWS) if (inSavedView(item, v.value, now)) counts[v.value] += 1;
  return counts;
}

/** New reminder time when the user postpones a due reminder: a whole number of days from now. */
export function postponedReminder(now: Date, days: number): string {
  return new Date(now.getTime() + days * 86_400_000).toISOString();
}
