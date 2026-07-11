import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";

type SavedRow = {
  id: string;
  user_id: string;
  title: string;
  company: string | null;
  reminder_at: string | null;
  deadline_at: string | null;
};

type JobRow = {
  id: string;
  user_id: string;
  role: string;
  company: string;
  status: string;
  updated_at: string;
};

type SubRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

type LogRow = { user_id: string; kind: string; ref_id: string; ref_stamp: string };

const ACTIVE_STATUSES = [
  "Applied",
  "Screening",
  "Interview R1",
  "Interview R2",
  "Final Round",
];

export const Route = createFileRoute("/api/public/hooks/send-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Lightweight auth: require Supabase anon key in the apikey header (matches pg_cron pattern).
        const apiKey = request.headers.get("apikey");
        const expected = process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!expected || apiKey !== expected) {
          return new Response("Unauthorized", { status: 401 });
        }

        const supabaseUrl = process.env.SUPABASE_URL!;
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
        const vapidPublic = process.env.VAPID_PUBLIC_KEY!;
        const vapidPrivate = process.env.VAPID_PRIVATE_KEY!;
        const vapidSubject = process.env.VAPID_SUBJECT || "mailto:reminders@huntbro.lovable.app";

        webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

        const admin = createClient(supabaseUrl, serviceKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });

        const now = new Date();
        const nowIso = now.toISOString();
        const in24hIso = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
        const stale14dIso = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();

        // 1) Due follow-up reminders
        const { data: due } = await admin
          .from("saved_jobs")
          .select("id,user_id,title,company,reminder_at,deadline_at")
          .lte("reminder_at", nowIso)
          .not("reminder_at", "is", null)
          .limit(200);

        // 2) Deadlines within next 24h
        const { data: soonDeadlines } = await admin
          .from("saved_jobs")
          .select("id,user_id,title,company,reminder_at,deadline_at")
          .gte("deadline_at", nowIso)
          .lte("deadline_at", in24hIso)
          .not("deadline_at", "is", null)
          .limit(200);

        // 3) Stale active jobs (updated_at older than 14 days)
        const { data: stale } = await admin
          .from("jobs")
          .select("id,user_id,role,company,status,updated_at")
          .in("status", ACTIVE_STATUSES)
          .lte("updated_at", stale14dIso)
          .limit(200);

        type Notice = {
          user_id: string;
          kind: "reminder" | "deadline" | "stale";
          ref_id: string;
          ref_stamp: string;
          title: string;
          body: string;
          url: string;
        };

        const notices: Notice[] = [];

        for (const r of (due ?? []) as SavedRow[]) {
          notices.push({
            user_id: r.user_id,
            kind: "reminder",
            ref_id: r.id,
            ref_stamp: r.reminder_at ?? "",
            title: "Follow-up reminder",
            body: r.company ? `${r.title} · ${r.company}` : r.title,
            url: "/saved",
          });
        }
        for (const r of (soonDeadlines ?? []) as SavedRow[]) {
          notices.push({
            user_id: r.user_id,
            kind: "deadline",
            ref_id: r.id,
            ref_stamp: r.deadline_at ?? "",
            title: "Deadline approaching",
            body: `${r.title}${r.company ? ` · ${r.company}` : ""} — due ${new Date(r.deadline_at!).toLocaleString()}`,
            url: "/saved",
          });
        }
        for (const r of (stale ?? []) as JobRow[]) {
          // Bucket to the ISO date so we re-nudge at most once per day per job.
          const bucket = now.toISOString().slice(0, 10);
          notices.push({
            user_id: r.user_id,
            kind: "stale",
            ref_id: r.id,
            ref_stamp: bucket,
            title: "Stale application",
            body: `${r.role} @ ${r.company} — no update for 14+ days`,
            url: `/jobs/${r.id}`,
          });
        }

        if (notices.length === 0) {
          return Response.json({ ok: true, sent: 0, skipped: 0 });
        }

        // Filter out already-notified using notification_log
        const keys = notices.map(
          (n) => `${n.user_id}|${n.kind}|${n.ref_id}|${n.ref_stamp}`,
        );
        const userIds = Array.from(new Set(notices.map((n) => n.user_id)));

        const { data: alreadyRows } = await admin
          .from("notification_log")
          .select("user_id,kind,ref_id,ref_stamp")
          .in("user_id", userIds);
        const alreadySet = new Set(
          ((alreadyRows ?? []) as LogRow[]).map(
            (r) => `${r.user_id}|${r.kind}|${r.ref_id}|${r.ref_stamp}`,
          ),
        );
        const fresh = notices.filter(
          (_n, i) => !alreadySet.has(keys[i]),
        );

        if (fresh.length === 0) {
          return Response.json({ ok: true, sent: 0, skipped: notices.length });
        }

        // Load all push subs for the affected users
        const freshUserIds = Array.from(new Set(fresh.map((n) => n.user_id)));
        const { data: subs } = await admin
          .from("push_subscriptions")
          .select("id,user_id,endpoint,p256dh,auth")
          .in("user_id", freshUserIds);

        const subsByUser = new Map<string, SubRow[]>();
        for (const s of (subs ?? []) as SubRow[]) {
          const arr = subsByUser.get(s.user_id) ?? [];
          arr.push(s);
          subsByUser.set(s.user_id, arr);
        }

        let sent = 0;
        let failed = 0;
        const deadEndpoints: string[] = [];
        const logInserts: LogRow[] = [];

        for (const n of fresh) {
          const userSubs = subsByUser.get(n.user_id) ?? [];
          if (userSubs.length === 0) {
            // No devices subscribed — still log so we don't retry endlessly.
            logInserts.push({
              user_id: n.user_id,
              kind: n.kind,
              ref_id: n.ref_id,
              ref_stamp: n.ref_stamp,
            });
            continue;
          }
          const payload = JSON.stringify({
            title: n.title,
            body: n.body,
            url: n.url,
            tag: `${n.kind}-${n.ref_id}`,
          });
          let anySuccess = false;
          for (const s of userSubs) {
            try {
              await webpush.sendNotification(
                { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
                payload,
              );
              sent++;
              anySuccess = true;
            } catch (err: unknown) {
              failed++;
              const status = (err as { statusCode?: number }).statusCode;
              if (status === 404 || status === 410) deadEndpoints.push(s.endpoint);
            }
          }
          if (anySuccess) {
            logInserts.push({
              user_id: n.user_id,
              kind: n.kind,
              ref_id: n.ref_id,
              ref_stamp: n.ref_stamp,
            });
          }
        }

        if (deadEndpoints.length) {
          await admin.from("push_subscriptions").delete().in("endpoint", deadEndpoints);
        }
        if (logInserts.length) {
          await admin.from("notification_log").upsert(logInserts, {
            onConflict: "user_id,kind,ref_id,ref_stamp",
          });
        }

        return Response.json({
          ok: true,
          sent,
          failed,
          skipped: notices.length - fresh.length,
          dead: deadEndpoints.length,
        });
      },
    },
  },
});
