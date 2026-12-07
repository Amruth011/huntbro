import { STATUSES } from "@/lib/jobs-shared";

/** Option value meaning "leave the application's stage as it is". */
export const KEEP_STAGE = "";

/** The stage to save when logging an activity, or null when nothing should change. Only known stages are ever written. */
export function stageChange(current: string | null | undefined, chosen: string): string | null {
  const next = chosen.trim();
  if (!next || next === (current ?? "").trim()) return null;
  return (STATUSES as readonly string[]).includes(next) ? next : null;
}
