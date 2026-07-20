import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { playNotificationSound } from "@/lib/notification-sounds";

type DueRow = {
  id: string;
  title: string;
  company: string | null;
  reminder_at: string | null;
  deadline_at: string | null;
};

const STORAGE_KEY = "huntbro:reminders:notified";
const POLL_MS = 60_000;

function loadShown(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, number>;
  } catch {
    return {};
  }
}

function saveShown(map: Record<string, number>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function useReminderNotifications() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const check = async () => {
      const nowIso = new Date().toISOString();

      const { data: savedRows } = await supabase
        .from("saved_jobs")
        .select("id,title,company,reminder_at,deadline_at")
        .lte("reminder_at", nowIso)
        .not("reminder_at", "is", null)
        .order("reminder_at", { ascending: true })
        .limit(20);

      const { data: eventRows } = await supabase
        .from("job_events")
        .select("id,title,body,occurred_at,job_id")
        .eq("kind", "reminder")
        .lte("occurred_at", nowIso)
        .order("occurred_at", { ascending: true })
        .limit(20);

      if (cancelled) return;

      const shown = loadShown();
      let updated = false;
      const logRows: Array<{
        user_id: string;
        kind: string;
        ref_id: string;
        ref_stamp: string;
        title: string;
        body: string;
        url: string;
      }> = [];

      for (const row of (savedRows ?? []) as DueRow[]) {
        const stamp = row.reminder_at ?? "";
        const key = `saved:${row.id}:${stamp}`;
        if (shown[key]) continue;
        const body = row.company ? `${row.title} · ${row.company}` : row.title;
        toast("Follow-up reminder", {
          description: body,
          duration: 10_000,
          action: { label: "Open", onClick: () => navigate({ to: "/saved" }) },
        });
        shown[key] = Date.now();
        updated = true;
        logRows.push({
          user_id: user.id,
          kind: "user_reminder",
          ref_id: row.id,
          ref_stamp: stamp,
          title: "Follow-up reminder",
          body,
          url: "/saved",
        });
      }

      for (const row of (eventRows ?? []) as Array<{
        id: string; title: string; body: string | null; occurred_at: string; job_id: string;
      }>) {
        const key = `event:${row.id}:${row.occurred_at}`;
        if (shown[key]) continue;
        const desc = row.body ? `${row.title} — ${row.body}` : row.title;
        toast("Follow-up reminder", {
          description: desc,
          duration: 10_000,
          action: {
            label: "Open",
            onClick: () => navigate({ to: "/jobs/$id", params: { id: row.job_id } }),
          },
        });
        shown[key] = Date.now();
        updated = true;
        logRows.push({
          user_id: user.id,
          kind: "user_reminder",
          ref_id: row.id,
          ref_stamp: row.occurred_at,
          title: "Follow-up reminder",
          body: desc,
          url: `/jobs/${row.job_id}`,
        });
      }

      if (logRows.length) {
        await supabase
          .from("notification_log")
          .upsert(logRows, { onConflict: "user_id,kind,ref_id,ref_stamp" });
      }
      if (updated) saveShown(shown);
    };

    const initial = setTimeout(check, 2_000);
    const interval = setInterval(check, POLL_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);

    // Play kind-specific sound when the service worker delivers a push.
    const onSwMessage = (ev: MessageEvent) => {
      const data = ev.data as { type?: string; sound?: string } | null;
      if (data && data.type === "huntbro:sound" && data.sound) {
        playNotificationSound(data.sound);
      }
    };
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onSwMessage);
    }

    return () => {
      cancelled = true;
      clearTimeout(initial);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", onSwMessage);
      }
    };
  }, [user, navigate]);
}


