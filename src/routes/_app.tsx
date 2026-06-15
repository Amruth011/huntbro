import { createFileRoute, Outlet, Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Target, LayoutDashboard, PlusCircle, BarChart3, FileText, Bookmark, LogOut, Building2, Send, MessageSquareText } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/jobs/new", label: "Add Job", icon: PlusCircle },
  { to: "/saved", label: "Saved", icon: Bookmark },
  { to: "/outreach", label: "Outreach", icon: Building2 },
  { to: "/cold", label: "Cold Mail", icon: Send },
  { to: "/templates", label: "Templates", icon: MessageSquareText },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/resumes", label: "Resumes", icon: FileText },
] as const;

function AppLayout() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  if (loading || !user) {
    return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading…</div>;
  }

  return (
    <div className="min-h-screen app-aurora">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-border/60 glass-strong md:flex">
        <div className="flex h-16 items-center gap-2 border-b border-border/60 px-5">
          <div className="grid h-8 w-8 place-items-center rounded-md bg-primary text-primary-foreground shadow-[0_6px_20px_-6px_var(--primary)]">
            <Target className="h-4 w-4" />
          </div>
          <span className="text-base font-semibold">Huntbro</span>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active = location.pathname === item.to || (item.to === "/dashboard" && location.pathname === "/");
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                  active ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border p-3">
          <div className="mb-2 truncate px-3 text-xs text-muted-foreground">{user.email}</div>
          <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => signOut().then(() => navigate({ to: "/" }))}>
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </Button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur md:hidden">
        <Link to="/dashboard" className="flex items-center gap-2">
          <div className="grid h-7 w-7 place-items-center rounded-md bg-primary text-primary-foreground">
            <Target className="h-3.5 w-3.5" />
          </div>
          <span className="font-semibold">Huntbro</span>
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
      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-sidebar/95 backdrop-blur md:hidden">
        <div className="flex overflow-x-auto scrollbar-none">
          {navItems.map((item) => {
            const active = location.pathname === item.to || (item.to === "/dashboard" && location.pathname === "/");
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex min-w-[72px] flex-1 flex-col items-center gap-1 px-2 py-2 text-[11px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <item.icon className={cn("h-[18px] w-[18px]", active && "drop-shadow-[0_0_6px_var(--primary)]")} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
