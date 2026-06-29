import { createFileRoute, Outlet, Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, PlusCircle, BarChart3, FileText, Bookmark, LogOut, Building2, Send, MessageSquareText } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/Logo";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

type CountKey = "jobs" | "saved" | "outreach" | "cold" | "templates" | "resumes";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, countKey: null as CountKey | null },
  { to: "/jobs/new", label: "Add Job", icon: PlusCircle, countKey: "jobs" as CountKey },
  { to: "/saved", label: "Saved", icon: Bookmark, countKey: "saved" as CountKey },
  { to: "/outreach", label: "Outreach", icon: Building2, countKey: "outreach" as CountKey },
  { to: "/cold", label: "Cold Mail", icon: Send, countKey: "cold" as CountKey },
  { to: "/templates", label: "Templates", icon: MessageSquareText, countKey: "templates" as CountKey },
  { to: "/analytics", label: "Analytics", icon: BarChart3, countKey: null as CountKey | null },
  { to: "/resumes", label: "Resumes", icon: FileText, countKey: "resumes" as CountKey },
] as const;

function useNavCounts(enabled: boolean) {
  return useQuery({
    queryKey: ["nav-counts"],
    enabled,
    staleTime: 30_000,
    queryFn: async (): Promise<Record<CountKey, number>> => {
      const tables: Record<CountKey, string> = {
        jobs: "jobs",
        saved: "saved_jobs",
        outreach: "outreach_targets",
        cold: "outreach_log",
        templates: "message_templates",
        resumes: "resumes",
      };
      const entries = await Promise.all(
        (Object.entries(tables) as [CountKey, string][]).map(async ([k, t]) => {
          const { count } = await supabase.from(t as any).select("*", { count: "exact", head: true });
          return [k, count ?? 0] as const;
        })
      );
      return Object.fromEntries(entries) as Record<CountKey, number>;
    },
  });
}

function fmtCount(n: number) {
  if (n > 99) return "99+";
  return String(n);
}

function CountBadge({ n, className }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span
      className={cn(
        "inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums",
        "bg-foreground text-background",
        className
      )}
    >
      {fmtCount(n)}
    </span>
  );
}

function AppLayout() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  const { data: counts } = useNavCounts(!!user);

  if (loading || !user) {
    return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading…</div>;
  }

  return (
    <div className="min-h-screen app-aurora">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-border/60 glass-strong md:flex">
        <div className="flex h-16 items-center gap-2 border-b border-border/60 px-5">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-foreground text-background">
            <Target className="h-4 w-4" />
          </div>
          <span className="text-base font-semibold tracking-tight">Huntbro</span>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active = location.pathname === item.to || (item.to === "/dashboard" && location.pathname === "/");
            const n = item.countKey ? counts?.[item.countKey] ?? 0 : 0;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                  active ? "bg-foreground/10 text-foreground font-medium" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                )}
              >
                <item.icon className="h-4 w-4" />
                <span className="flex-1">{item.label}</span>
                {item.countKey ? <CountBadge n={n} /> : null}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border/60 p-3">
          <div className="mb-2 truncate px-3 text-xs text-muted-foreground">{user.email}</div>
          <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => signOut().then(() => navigate({ to: "/" }))}>
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </Button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border/60 glass px-4 md:hidden">
        <Link to="/dashboard" className="flex items-center gap-2">
          <div className="grid h-7 w-7 place-items-center rounded-lg bg-foreground text-background">
            <Target className="h-3.5 w-3.5" />
          </div>
          <span className="font-semibold tracking-tight">Huntbro</span>
        </Link>
        <Button variant="ghost" size="sm" onClick={() => signOut().then(() => navigate({ to: "/" }))}>
          <LogOut className="h-4 w-4" />
        </Button>
      </header>


      <main className="md:pl-60">
        <div className="mx-auto max-w-6xl p-6 md:p-10">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom nav — horizontally scrollable so all items fit comfortably */}
      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-border/60 glass-strong md:hidden">
        <div className="flex overflow-x-auto scrollbar-none">
          {navItems.map((item) => {
            const active = location.pathname === item.to || (item.to === "/dashboard" && location.pathname === "/");
            const n = item.countKey ? counts?.[item.countKey] ?? 0 : 0;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex min-w-[72px] flex-1 flex-col items-center gap-1 px-2 py-2 text-[11px] font-medium transition-colors",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <div className="relative">
                  <item.icon className="h-[18px] w-[18px]" />
                  {item.countKey && n > 0 ? (
                    <CountBadge n={n} className="absolute -right-2 -top-2 h-[14px] min-w-[14px] px-1 text-[9px]" />
                  ) : null}
                </div>
                <span className="truncate">{item.label}</span>

              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
