/** Keyboard shortcuts for the dashboard application list (Gmail/Linear style). */
export type ListShortcut = "search" | "next" | "prev" | "toggle" | "open" | "edit" | "log" | "followup" | "briefing" | "debrief" | "help" | "escape";

export type KeyLike = { key: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean };

/** Maps a key press to a list action. Modifier combos (Ctrl/⌘/Alt) never trigger, so browser and app shortcuts keep working. */
export function shortcutFor(e: KeyLike): ListShortcut | null {
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  switch (e.key) {
    case "/": return "search";
    case "j": case "J": return "next";
    case "k": case "K": return "prev";
    case "x": case "X": return "toggle";
    case "Enter": case "o": case "O": return "open";
    case "e": case "E": return "edit";
    case "l": case "L": return "log";
    case "f": case "F": return "followup";
    case "b": case "B": return "briefing";
    case "d": case "D": return "debrief";
    case "?": return "help";
    case "Escape": return "escape";
    default: return null;
  }
}

/** Moves the highlighted row; the first press lands on the first row, and the cursor stops at either end. */
export function moveCursor(ids: readonly string[], current: string | null, delta: 1 | -1): string | null {
  if (ids.length === 0) return null;
  const idx = current === null ? -1 : ids.indexOf(current);
  if (idx === -1) return delta === 1 ? (ids[0] ?? null) : (ids[ids.length - 1] ?? null);
  const next = Math.min(ids.length - 1, Math.max(0, idx + delta));
  return ids[next] ?? null;
}

/** True when the key press belongs to a text field, menu or open dialog rather than the list. */
export function shouldIgnoreShortcut(target: EventTarget | null): boolean {
  if (typeof document === "undefined") return true;
  const el = target instanceof HTMLElement ? target : null;
  if (el) {
    if (el.isContentEditable) return true;
    if (el.closest("input, textarea, select, [role='combobox'], [role='listbox'], [role='menu'], [role='dialog'], [role='alertdialog']")) return true;
  }
  return !!document.querySelector("[role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox']");
}

export const LIST_SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ["/"], label: "Search applications" },
  { keys: ["j"], label: "Next application" },
  { keys: ["k"], label: "Previous application" },
  { keys: ["x"], label: "Select / unselect for bulk actions" },
  { keys: ["Enter"], label: "Open application" },
  { keys: ["e"], label: "Edit application" },
  { keys: ["l"], label: "Log a call, email, interview or note" },
  { keys: ["f"], label: "Write a follow-up" },
  { keys: ["b"], label: "Open interview briefing" },
  { keys: ["d"], label: "Debrief an interview" },
  { keys: ["Esc"], label: "Clear highlight and selection" },
  { keys: ["?"], label: "Show these shortcuts" },
  { keys: ["Ctrl / ⌘", "K"], label: "Command palette (any page)" },
];
