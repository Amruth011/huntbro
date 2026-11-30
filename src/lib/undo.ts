import type { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const UNDO_MS = 6000;

type Row = { id: string };

/**
 * Optimistically removes a row from a cached list and shows an "Undo" toast.
 * The real delete only runs after the grace window — undo simply cancels it.
 */
export function undoableDelete(opts: {
  qc: QueryClient;
  /** Query keys holding arrays of rows with an `id`. First one is snapshotted for restore. */
  queryKeys: readonly unknown[][];
  /** One row ID, or several for a bulk delete. */
  id: string | string[];
  /** e.g. "Saved job" -> toast reads "Saved job deleted". */
  label: string;
  description?: string;
  commit: () => Promise<void>;
  delayMs?: number;
}) {
  const { qc, queryKeys, id, label, description, commit, delayMs = UNDO_MS } = opts;

  const ids = new Set(Array.isArray(id) ? id : [id]);
  const snapshots = queryKeys.map((key) => [key, qc.getQueryData(key)] as const);
  for (const key of queryKeys) {
    qc.setQueryData(key, (old: unknown) =>
      Array.isArray(old) ? (old as Row[]).filter((r) => !ids.has(r?.id)) : old,
    );
  }

  let cancelled = false;
  const timer = setTimeout(async () => {
    if (cancelled) return;
    try {
      await commit();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `Couldn't delete ${label.toLowerCase()}`);
    } finally {
      for (const key of queryKeys) qc.invalidateQueries({ queryKey: key });
    }
  }, delayMs);

  toast(`${label} deleted`, {
    description,
    duration: delayMs,
    action: {
      label: "Undo",
      onClick: () => {
        cancelled = true;
        clearTimeout(timer);
        for (const [key, data] of snapshots) qc.setQueryData(key, data);
        toast.success("Restored");
      },
    },
  });
}

/**
 * Generic undoable change (status flips, moves). Applies immediately in the UI,
 * commits after the grace window unless the user undoes it.
 */
export function undoableChange(opts: {
  message: string;
  description?: string;
  commit: () => Promise<void> | void;
  revert: () => void;
  onSettled?: () => void;
  delayMs?: number;
}) {
  const { message, description, commit, revert, onSettled, delayMs = UNDO_MS } = opts;
  let cancelled = false;
  const timer = setTimeout(async () => {
    if (cancelled) return;
    try {
      await commit();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
      revert();
    } finally {
      onSettled?.();
    }
  }, delayMs);

  toast(message, {
    description,
    duration: delayMs,
    action: {
      label: "Undo",
      onClick: () => {
        cancelled = true;
        clearTimeout(timer);
        revert();
        onSettled?.();
      },
    },
  });
}
