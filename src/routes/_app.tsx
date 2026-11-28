import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute, Outlet, Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard,
  PlusCircle,
  BarChart3,
  FileText,
  Bookmark,
  LogOut,
  Building2,
  
  Menu,
  MoreHorizontal,
  Search,
  Chrome,
  HeartHandshake, MessagesSquare, ScrollText, Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/Logo";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/local-db";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CommandPalette } from "@/components/CommandPalette";
import { AppShellSkeleton } from "@/components/Skeletons";
import { useReminderNotifications } from "@/hooks/use-reminder-notifications";
import { NotificationBell } from "@/components/NotificationBell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { InstallAppButton } from "@/components/InstallAppButton";
import { WalkthroughButton } from "@/components/Walkthrough";

export const Route = createFileRoute("/_app")({
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <RouteNotFound />,
  component: AppLayout,
});

type CountKey = "jobs" | "saved" | "outreach" | "resumes";

type NavItem = {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  countKey: CountKey | null;
  /** Extra paths that belong to this entry (sub-views of one hub). */
  also?: string[];
  /** Shown next to entries only the owner can see. */
  private?: boolean;
};

const isItemActive = (item: NavItem, path: string) => path === item.to || !!item.also?.includes(path);

const navGroups: { label: string; items: NavItem[] }[] = [
  { label: "Hunter Feed", items: [
      { to: "/community", label: "Feed", icon: MessagesSquare, countKey: null },
      { to: "/wins-vents", label: "Wins & Vents", icon: HeartHandshake, countKey: null, private: true },
  ] },
  { label: "Job Tracker", items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, countKey: null },
      { to: "/jobs/new", label: "Add job", icon: PlusCircle, countKey: "jobs" },
      { to: "/saved", label: "Saved", icon: Bookmark, countKey: "saved" },
      { to: "/resumes", label: "Resumes", icon: ScrollText, countKey: "resumes" },
      { to: "/analytics", label: "Analytics", icon: BarChart3, countKey: null },
  ] },
  { label: "Interview Prep", items: [
      { to: "/interview-prep", label: "Interview Prep", icon: FileText, countKey: null },
  ] },
  { label: "Outreach", items: [
      { to: "/outreach", label: "Outreach", icon: Building2, countKey: "outreach", also: ["/cold", "/templates"] },
      { to: "/extension", label: "Extension", icon: Chrome, countKey: null },
  ] },
];

const allItems: NavItem[] = navGroups.flatMap((g) => g.items);

// Primary mobile bottom bar — 4 most-used + "More"
const mobilePrimary: NavItem[] = [
  allItems.find((i) => i.to === "/community")!,
  allItems.find((i) => i.to === "/dashboard")!,
  allItems.find((i) => i.to === "/jobs/new")!,
  allItems.find((i) => i.to === "/outreach")!,
];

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
        resumes: "resumes",
      };
      const entries = await Promise.all(
        (Object.entries(tables) as [CountKey, string][]).map(async ([k, t]) => {
          const { count } = await supabase
            .from(t as any)
            .select("*", { count: "exact", head: true });
          return [k, count ?? 0] as const;
        }),
      );
      return Object.fromEntries(entries) as Record<CountKey, number>;
    },
  });
}

const fmtCount = (n: number) => (n > 99 ? "99+" : String(n));

function CountBadge({
  n,
  active,
  className,
}: {
  n: number;
  active?: boolean;
  className?: string;
}) {
  if (!n) return null;
  return (
    <span
      className={cn(
        "inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums",
        active
          ? "bg-primary-foreground/20 text-primary-foreground"
          : "bg-foreground/10 text-foreground/80",
        className,
      )}
    >
      {fmtCount(n)}
    </span>
  );
}

function initials(email?: string | null) {
  if (!email) return "?";
  const base = email.split("@")[0] ?? "";
  return base.slice(0, 2).toUpperCase();
}

function NavList({
  counts,
  currentPath,
  onNavigate,
}: {
  counts?: Record<CountKey, number>;
  currentPath: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto p-3">
      {navGroups.map((group) => (
        <div key={group.label} className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">
            {group.label}
          </div>
          {group.items.map((item) => {
            const active = isItemActive(item, currentPath);
            const n = item.countKey ? counts?.[item.countKey] ?? 0 : 0;
            return (
              <Link
                key={item.to}
                to={item.to}
                preload="render"
                onClick={onNavigate}
                className={cn(
                  "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                )}
              >
                <item.icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-transform",
                    !active && "group-hover:scale-105",
                  )}
                />
                <span className="flex-1 truncate">{item.label}</span>
                {item.private ? (
                  <span title="Only you can see this" className={cn("inline-flex shrink-0 items-center gap-1 text-[10px] font-medium", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                    <Lock className="h-3 w-3" aria-hidden />Private
                  </span>
                ) : null}
                {item.countKey ? <CountBadge n={n} active={active} /> : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function UserFooter({
  email,
  onSignOut,
}: {
  email: string | null | undefined;
  onSignOut: () => void;
}) {
  return (
    <div className="border-t border-border/60 p-3">
      <WalkthroughButton />
      <div className="mb-2 empty:hidden">
        <InstallAppButton />
      </div>
      <div className="mb-2 flex items-center gap-2.5 px-2 py-1.5">
        <Avatar className="h-8 w-8">
          <AvatarFallback className="bg-foreground text-background text-[11px] font-semibold">
            {initials(email)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-medium">{email}</div>
          <div className="text-[10px] text-muted-foreground">Signed in</div>
        </div>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start text-muted-foreground hover:text-foreground"
        onClick={onSignOut}
      >
        <LogOut className="mr-2 h-4 w-4" /> Sign out
      </Button>
      <div className="mt-1 flex items-center gap-3 px-3 text-[10px] text-muted-foreground">
        <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
        <Link to="/terms" className="hover:text-foreground">Terms</Link>
      </div>

    </div>
  );
}

function AppLayout() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  // Close the mobile sheet whenever the route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Global ⌘K / Ctrl+K to open command palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const { data: counts } = useNavCounts(!!user);
  useReminderNotifications();

  if (loading || !user) {
    return <AppShellSkeleton />;
  }

  const handleSignOut = () => signOut().then(() => navigate({ to: "/" }));

  return (
    <div className="min-h-screen app-aurora">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-border/60 glass-strong md:flex">
        <div className="flex h-16 items-center justify-between gap-2 border-b border-border/60 px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <Logo className="h-[32px] w-[32px] rounded-lg" />
            <span className="text-base font-semibold tracking-tight">Huntbro</span>
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <NotificationBell />
          </div>
        </div>
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="flex w-full items-center gap-2 rounded-lg border border-border/60 bg-background/60 px-3 py-2 text-xs text-muted-foreground transition hover:bg-background/90 hover:text-foreground"
            aria-label="Open command palette"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="flex-1 text-left">Search or jump to…</span>
            <kbd className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold">⌘K</kbd>
          </button>
        </div>
        <NavList counts={counts} currentPath={location.pathname} />
        <UserFooter email={user.email} onSignOut={handleSignOut} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border/60 glass px-3 md:hidden">
        <div className="flex items-center gap-2">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0 flex flex-col">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <div className="flex h-16 items-center gap-2.5 border-b border-border/60 px-5">
                <Logo className="h-[32px] w-[32px] rounded-lg" />
                <span className="text-base font-semibold tracking-tight">Huntbro</span>
              </div>
              <NavList
                counts={counts}
                currentPath={location.pathname}
                onNavigate={() => setMobileOpen(false)}
              />
              <UserFooter email={user.email} onSignOut={handleSignOut} />
            </SheetContent>
          </Sheet>
          <Link to="/" className="flex items-center gap-2">
            <Logo className="h-[26px] w-[26px] rounded-lg" />
            <span className="font-semibold tracking-tight">Huntbro</span>
          </Link>
        </div>
        <div className="flex items-center gap-1">
          <WalkthroughButton compact />
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            aria-label="Search"
            onClick={() => setCmdOpen(true)}
          >
            <Search className="h-5 w-5" />
          </Button>
          <ThemeToggle />
          <NotificationBell />
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-foreground text-background text-[11px] font-semibold">
              {initials(user.email)}
            </AvatarFallback>
          </Avatar>
        </div>
      </header>

      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />

      <main className="md:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 md:px-10 md:py-10">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom nav — 4 primary + "More" opens sheet */}
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border/60 glass-strong pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="grid grid-cols-5">
          {mobilePrimary.map((item) => {
            const active = isItemActive(item, location.pathname);
            const n = item.countKey ? counts?.[item.countKey] ?? 0 : 0;
            return (
              <Link
                key={item.to}
                to={item.to}
                preload="render"
                className={cn(
                  "flex flex-col items-center justify-center gap-1 px-2 py-2 text-[10px] font-medium transition-colors",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <div className="relative">
                  <item.icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.4 : 2} />
                  {item.countKey && n > 0 ? (
                    <span className="absolute -right-2 -top-1.5 inline-flex h-[14px] min-w-[14px] items-center justify-center rounded-full bg-foreground px-1 text-[9px] font-semibold leading-none text-background">
                      {fmtCount(n)}
                    </span>
                  ) : null}
                </div>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex flex-col items-center justify-center gap-1 px-2 py-2 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <MoreHorizontal className="h-[19px] w-[19px]" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
