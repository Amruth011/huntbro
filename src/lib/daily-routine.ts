export type RoutineTask = "followup" | "practice" | "pipeline";
export type RoutineRoute = "/dashboard" | "/interview-prep" | "/jobs/new";
export const ROUTINE_TASKS: { key: RoutineTask; label: string; to: RoutineRoute }[] = [
  { key: "followup", label: "Check 1 follow-up", to: "/dashboard" },
  { key: "practice", label: "Practise 1 interview question", to: "/interview-prep" },
  { key: "pipeline", label: "Log or update 1 application", to: "/jobs/new" },
];
const KEY = "huntbro_daily_routine";
export const EVENT = "huntbro-routine";
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
type State = { day: string; done: RoutineTask[] };
/** Returns today's done list; anything saved on an earlier day is dropped (daily reset). */
export function readRoutine(raw: string | null, today = dayKey()): RoutineTask[] {
  try { const s = JSON.parse(raw || "null") as State | null; return s && s.day === today && Array.isArray(s.done) ? s.done : []; } catch { return []; }
}
export function toggleTask(done: RoutineTask[], t: RoutineTask, force?: boolean): RoutineTask[] {
  const on = force ?? !done.includes(t);
  return on ? (done.includes(t) ? done : [...done, t]) : done.filter((x) => x !== t);
}
export function loadRoutine(): RoutineTask[] { return typeof localStorage === "undefined" ? [] : readRoutine(localStorage.getItem(KEY)); }
export function saveRoutine(done: RoutineTask[]) {
  localStorage.setItem(KEY, JSON.stringify({ day: dayKey(), done }));
  window.dispatchEvent(new Event(EVENT));
}
export function markRoutine(t: RoutineTask) {
  if (typeof window === "undefined") return;
  const cur = loadRoutine(); if (!cur.includes(t)) saveRoutine(toggleTask(cur, t, true));
}

/** Where a routine step takes you: the follow-up list when something is waiting, otherwise the page that does the step. */
export type RoutineJump = { kind: "followups" } | { kind: "idle"; message: string } | { kind: "link"; to: RoutineRoute };
export function routineJump(t: RoutineTask, followUpsWaiting: number): RoutineJump {
  if (t === "followup") return followUpsWaiting > 0 ? { kind: "followups" } : { kind: "idle", message: "No follow-ups are due today" };
  return { kind: "link", to: t === "practice" ? "/interview-prep" : "/jobs/new" };
}
