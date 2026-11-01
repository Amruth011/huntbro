import { useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

type NotificationRow = {
  id: string;
  kind: string;
  title: string | null;
  body: string | null;
  url: string | null;
  sent_at: string;
};

const KIND_FALLBACK: Record<string, { title: string; body: string; url: string }> = {
  user_reminder: {
    title: "Follow-up reminder",
    body: "A follow-up you scheduled is due.",
    url: "/saved",
  },
  saved_15d: {
    title: "Saved job waiting 15 days",
    body: "A saved job has been sitting for 15 days — apply or archive it.",
    url: "/saved",
  },
  applied_15d: {
    title: "Check application status",
    body: "An application you sent is 15 days old. Time to nudge or follow up.",
    url: "/dashboard",
  },
  auto_ghost_30d: {
    title: "Moved to Ghosted",
    body: "An applied job crossed 30 days with no update and was moved to Ghosted.",
    url: "/dashboard",
  },
  daily_morning: {
    title: "Start today’s job hunt",
    body: "Apply to a few roles and send outreach before the day gets busy.",
    url: "/jobs/new",
  },
  daily_evening_zero: {
    title: "Daily job hunt check-in",
    body: "You applied 0 jobs and saved 0 jobs today.",
    url: "/dashboard",
  },
};

function resolveNotification(r: NotificationRow) {
  const fb = KIND_FALLBACK[r.kind];
  return {
    title: r.title ?? fb?.title ?? "Notification",
    body: r.body ?? fb?.body ?? null,
    url: r.url ?? fb?.url ?? null,
  };
}

// Read state is device-local: the shared notifications table has no read_at
// column in the user-managed database, so we track read ids in localStorage.
const readKey = (userId: string) => `huntbro-notif-read:${userId}`;

function loadReadIds(userId: string): Set<string> {
  try {
    const raw = localStorage.getItem(readKey(userId));
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveReadIds(userId: string, ids: Set<string>) {
  try {
    localStorage.setItem(readKey(userId), JSON.stringify(Array.from(ids).slice(-500)));
  } catch {
    /* Best-effort persistence. */
  }
}

export function NotificationBell({ className }: { className?: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ["notifications", user?.id],
    enabled: !!user,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<NotificationRow[]> => {
      const { data } = await supabase
        .from("notification_log")
        .select("id,kind,title,body,url,sent_at")
        .order("sent_at", { ascending: false })
        .limit(30);
      return (data ?? []) as NotificationRow[];
    },
  });

  const rows = data ?? [];
  const readIds = useMemo(() => (user ? loadReadIds(user.id) : new Set<string>()), [user?.id, rows]);
  const unread = useMemo(() => rows.filter((r) => !readIds.has(r.id)).length, [rows, readIds]);

  const markRead = (ids: string[]) => {
    if (!ids.length || !user) return;
    const next = new Set(readIds);
    ids.forEach((id) => next.add(id));
    saveReadIds(user.id, next);
    qc.invalidateQueries({ queryKey: ["notifications", user.id] });
    qc.setQueryData(["notifications", user.id], rows.map((r) => ({ ...r })));
  };

  const handleOpen = (row: NotificationRow) => {
    if (!readIds.has(row.id)) markRead([row.id]);
    const { url } = resolveNotification(row);
    if (url) navigate({ to: url });
  };

  const markAll = () => {
    const ids = rows.filter((r) => !readIds.has(r.id)).map((r) => r.id);
    if (ids.length) markRead(ids);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("relative h-9 w-9", className)}
          aria-label={unread ? `${unread} unread notifications` : "Notifications"}
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute right-1 top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-foreground px-1 text-[9px] font-semibold leading-none text-background">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <div className="text-sm font-semibold">Notifications</div>
          {unread > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 text-xs"
              onClick={markAll}
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </Button>
          )}
        </div>
        <ScrollArea className="h-[360px]">
          {rows.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              No notifications yet. Reminders and daily nudges will appear here.
            </div>
          ) : (
            <ul className="divide-y">
              {rows.map((r) => {
                const isUnread = !readIds.has(r.id);
                const { title, body } = resolveNotification(r);
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => handleOpen(r)}
                      className={cn(
                        "flex w-full items-start gap-2 px-3 py-2.5 text-left transition-colors hover:bg-muted/50",
                        isUnread && "bg-muted/30",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                          isUnread ? "bg-foreground" : "bg-transparent",
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="truncate text-xs font-semibold">
                            {title}
                          </div>
                          <div className="shrink-0 text-[10px] text-muted-foreground">
                            {formatDistanceToNow(new Date(r.sent_at), { addSuffix: true })}
                          </div>
                        </div>
                        {body && (
                          <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                            {body}
                          </div>
                        )}
                      </div>
                      {isUnread && (
                        <Check
                          className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100"
                          aria-hidden
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
