import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { undoableDelete } from "@/lib/undo";
import { chunk, groupIdsByStatus } from "@/lib/stale-triage";
import type { Job } from "@/lib/jobs-shared";

const plural = (n: number) => `${n} application${n === 1 ? "" : "s"}`;

async function updateStatus(ids: string[], status: string) {
  for (const batch of chunk(ids)) {
    const { error } = await supabase.from("jobs").update({ status }).in("id", batch);
    if (error) throw error;
  }
}

/** Change or delete many applications at once, with one Undo for the whole batch. */
export function useBulkJobActions() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const key = ["jobs", user?.id];

  async function setStatus(ids: string[], status: string): Promise<boolean> {
    const prev = qc.getQueryData<Job[]>(key) ?? [];
    const groups = groupIdsByStatus(prev, ids, status);
    const changed = new Set([...groups.values()].flat());
    if (changed.size === 0) {
      toast.info(`Already ${status}`);
      return true;
    }
    await qc.cancelQueries({ queryKey: key });
    qc.setQueryData<Job[]>(key, (old) => old?.map((j) => (changed.has(j.id) ? { ...j, status } : j)) ?? old);
    try {
      await updateStatus([...changed], status);
    } catch (e) {
      qc.setQueryData(key, prev);
      toast.error(e instanceof Error ? e.message : "Couldn't update those applications");
      return false;
    } finally {
      void qc.invalidateQueries({ queryKey: ["jobs"] });
    }
    toast.success(`${plural(changed.size)} moved to ${status}`, {
      duration: 8000,
      action: {
        label: "Undo",
        onClick: async () => {
          try {
            for (const [before, gids] of groups) await updateStatus(gids, before);
            toast.success("Restored");
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Couldn't undo");
          } finally {
            void qc.invalidateQueries({ queryKey: ["jobs"] });
          }
        },
      },
    });
    return true;
  }

  function remove(ids: string[]) {
    if (ids.length === 0) return;
    undoableDelete({
      qc,
      queryKeys: [key],
      id: ids,
      label: ids.length === 1 ? "Application" : `${ids.length} applications`,
      commit: async () => {
        for (const batch of chunk(ids)) {
          const { error } = await supabase.from("jobs").delete().in("id", batch);
          if (error) throw error;
        }
      },
    });
  }

  return { setStatus, remove };
}
