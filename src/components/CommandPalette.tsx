import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  LayoutDashboard,
  PlusCircle,
  Bookmark,
  Building2,
  Send,
  MessageSquareText,
  BarChart3,
  FileText,
  Briefcase,
  LogOut,
  Search,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const NAV_ACTIONS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, keywords: "home overview" },
  { to: "/jobs/new", label: "Add job", icon: PlusCircle, keywords: "new create application" },
  { to: "/saved", label: "Saved jobs", icon: Bookmark, keywords: "bookmarks later" },
  { to: "/outreach", label: "Outreach targets", icon: Building2, keywords: "companies contacts" },
  { to: "/cold", label: "Cold mail", icon: Send, keywords: "email dm" },
  { to: "/templates", label: "Templates", icon: MessageSquareText, keywords: "messages snippets" },
  { to: "/analytics", label: "Analytics", icon: BarChart3, keywords: "stats charts funnel" },
  { to: "/resumes", label: "Resumes", icon: FileText, keywords: "cv files" },
] as const;

export function CommandPalette({ open, onOpenChange }: Props) {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const { data: jobs } = useQuery({
    enabled: open,
    queryKey: ["cmdk-jobs"],
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("jobs")
        .select("id, role, company, status")
        .order("updated_at", { ascending: false })
        .limit(50);
      return data ?? [];
    },
  });

  const { data: saved } = useQuery({
    enabled: open,
    queryKey: ["cmdk-saved"],
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("saved_jobs")
        .select("id, title, company")
        .order("updated_at", { ascending: false })
        .limit: 20 as any;
      return data ?? [];
    },
  });

  const run = (fn: () => void) => {
    onOpenChange(false);
    // Small delay so the dialog close animation doesn't fight the navigation
    setTimeout(fn, 10);
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder="Search jobs, companies, or type a command…"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        <CommandGroup heading="Navigate">
          {NAV_ACTIONS.map((a) => (
            <CommandItem
              key={a.to}
              value={`${a.label} ${a.keywords}`}
              onSelect={() => run(() => navigate({ to: a.to }))}
            >
              <a.icon className="mr-2 h-4 w-4" />
              <span>{a.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Actions">
          <CommandItem
            value="add new job application"
            onSelect={() => run(() => navigate({ to: "/jobs/new" }))}
          >
            <PlusCircle className="mr-2 h-4 w-4" />
            <span>Add new job</span>
            <CommandShortcut>N</CommandShortcut>
          </CommandItem>
          <CommandItem
            value="sign out logout"
            onSelect={() => run(async () => {
              await signOut();
              navigate({ to: "/" });
            })}
          >
            <LogOut className="mr-2 h-4 w-4" />
            <span>Sign out</span>
          </CommandItem>
        </CommandGroup>

        {jobs && jobs.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Jobs">
              {jobs.map((j) => (
                <CommandItem
                  key={j.id}
                  value={`job ${j.role} ${j.company} ${j.status}`}
                  onSelect={() =>
                    run(() => navigate({ to: "/jobs/$id", params: { id: j.id } }))
                  }
                >
                  <Briefcase className="mr-2 h-4 w-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{j.role}</div>
                    <div className="truncate text-[11px] text-muted-foreground">
                      {j.company} · {j.status}
                    </div>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {saved && saved.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Saved">
              {saved.map((s: any) => (
                <CommandItem
                  key={s.id}
                  value={`saved ${s.title} ${s.company ?? ""}`}
                  onSelect={() => run(() => navigate({ to: "/saved" }))}
                >
                  <Bookmark className="mr-2 h-4 w-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{s.title}</div>
                    {s.company && (
                      <div className="truncate text-[11px] text-muted-foreground">
                        {s.company}
                      </div>
                    )}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
      <div className="flex items-center justify-between border-t px-3 py-2 text-[10px] text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Search className="h-3 w-3" />
          <span>Search across your workspace</span>
        </div>
        <div className="hidden gap-2 sm:flex">
          <kbd className="rounded bg-muted px-1.5 py-0.5">↑↓</kbd>
          <kbd className="rounded bg-muted px-1.5 py-0.5">↵</kbd>
          <kbd className="rounded bg-muted px-1.5 py-0.5">esc</kbd>
        </div>
      </div>
    </CommandDialog>
  );
}
