import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Building2, Send, MessageSquareText } from "lucide-react";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const tabs = [
  { to: "/outreach", label: "Contacts", icon: Building2, table: "outreach_targets" },
  { to: "/cold", label: "Sent mail", icon: Send, table: "outreach_log" },
  { to: "/templates", label: "Templates", icon: MessageSquareText, table: "message_templates" },
] as const;

/** Shared header for the Outreach hub: one workspace, three views of the same contacts and messages. */
export function OutreachTabs() {
  const { user } = useAuth();
  const { data: counts } = useQuery({
    queryKey: ["outreach-hub-counts", user?.id],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const results = await Promise.all(
        tabs.map(async (t) => {
          const { count } = await supabase.from(t.table).select("id", { count: "exact", head: true });
          return [t.to, count ?? 0] as const;
        }),
      );
      return Object.fromEntries(results) as Record<string, number>;
    },
  });

  return (
    <div className="space-y-2">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Outreach hub</p>
      <nav aria-label="Outreach sections" className="grid grid-cols-3 gap-1 rounded-lg border bg-muted/40 p-1 sm:inline-grid">
        {tabs.map((t) => {
          const Icon = t.icon;
          const n = counts?.[t.to];
          return (
            <Link
              key={t.to}
              to={t.to}
              activeOptions={{ exact: true }}
              className={cn(
                "flex min-w-0 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium transition-colors sm:px-3",
                "text-muted-foreground hover:bg-background/60 hover:text-foreground",
              )}
              activeProps={{ className: "bg-primary text-primary-foreground shadow-sm hover:bg-primary hover:text-primary-foreground", "aria-current": "page" }}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.label}</span>
              {typeof n === "number" && n > 0 && (
                <span className="rounded-full bg-foreground/10 px-1.5 text-[10px] font-semibold tabular-nums">{n > 99 ? "99+" : n}</span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
