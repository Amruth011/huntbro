import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { SOURCES } from "@/lib/jobs-shared";

export type SourceOption = { value: string; count: number };

/**
 * Source picker options: sources the user actually uses (custom or prebuilt)
 * ranked by frequency first, then the remaining prebuilt options.
 * "Other" always stays last so manual entry is discoverable.
 */
export function useSourceOptions() {
  const { user } = useAuth();

  const { data: used = [] } = useQuery({
    queryKey: ["source-usage", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("jobs")
        .select("source")
        .not("source", "is", null)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      const counts = new Map<string, number>();
      for (const row of (data ?? []) as { source: string | null }[]) {
        const s = (row.source ?? "").trim();
        if (!s || s === "Other") continue;
        counts.set(s, (counts.get(s) ?? 0) + 1);
      }
      return [...counts.entries()]
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
    },
  });

  const frequent = used.slice(0, 5);
  const frequentSet = new Set(frequent.map((f) => f.value));
  const rest = [
    ...used.slice(5).map((u) => u.value),
    ...SOURCES.filter((s) => s !== "Other"),
  ].filter((v, i, arr) => !frequentSet.has(v) && arr.indexOf(v) === i);

  const all = [...frequent.map((f) => f.value), ...rest, "Other"];

  return { frequent, rest, all, isKnown: (v: string) => all.includes(v) };
}
