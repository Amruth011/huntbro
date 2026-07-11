import { useEffect, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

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
    const parsed = JSON.parse(raw) as Record<string, number>;
    // prune anything older than 7 days
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const cleaned: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v > cutoff) cleaned[k] = v;
    }
    return cleaned;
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
  const askedPermission = useRef(false);

  useEffect(() => {
    if (!user) return;

    // Ask for browser-level permission once per session (non-blocking)
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default" &&
      !askedPermission.current
    ) {
      askedPermission.current = true;
      // Delay so it doesn't fire on page load
      const t = setTimeout(() => {
        Notification.requestPermission().catch(() => {});
      }, 4_000);
      return () => clearTimeout(t);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const check = async () => {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from("saved_jobs")
        .select("id,title,company,reminder_at,deadline_at")
        .or(`reminder_at.lte.${nowIso},deadline_at.lte.${nowIso}`)
        .order("reminder_at", { ascending: true, nullsFirst: false })
        .limit(20);

      if (cancelled || error || !data) return;

      const shown = loadShown();
      let updated = false;

      for (const row of data as DueRow[]) {
        // Key by id + reminder timestamp so a rescheduled reminder fires again.
        const stamp = row.reminder_at ?? row.deadline_at ?? "";
        const key = `${row.id}:${stamp}`;
        if (shown[key]) continue;

        const isDeadline =
          !row.reminder_at || (row.deadline_at && new Date(row.deadline_at) <= new Date());
        const title = isDeadline ? "Deadline reached" : "Follow-up reminder";
        const body = row.company ? `${row.title} · ${row.company}` : row.title;

        toast(title, {
          description: body,
          duration: 10_000,
          action: {
            label: "Open",
            onClick: () => navigate({ to: "/saved" }),
          },
        });

        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted" &&
          document.visibilityState !== "visible"
        ) {
          try {
            const n = new Notification(`Huntbro · ${title}`, {
              body,
              tag: `huntbro-reminder-${row.id}`,
            });
            n.onclick = () => {
              window.focus();
              navigate({ to: "/saved" });
              n.close();
            };
          } catch {
            // ignore
          }
        }

        shown[key] = Date.now();
        updated = true;
      }

      if (updated) saveShown(shown);
    };

    // initial delay so we don't race auth/session
    const initial = setTimeout(check, 2_000);
    const interval = setInterval(check, POLL_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      clearTimeout(initial);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, navigate]);
}
