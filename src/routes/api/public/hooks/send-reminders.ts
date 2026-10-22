import { createFileRoute } from "@tanstack/react-router";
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
  applied_date: string;
  updated_at: string;
};

type SubRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

type LogRow = {
  user_id: string;
  kind: string;
  ref_id: string;
  ref_stamp: string;
  title?: string;
  body?: string;
  url?: string;
};

type PushOutcome = {
  ok: boolean;
  endpoint: string;
  statusCode?: number;
  body?: string;
  message?: string;
};

import { DAY_MS, IST_OFFSET_MS, localDateKey, addDays, localDayRangeUtc } from "@/lib/reminder-dates";
const ACTIVE_STATUSES = [
  "Applied",
  "Screening",
  "Interview R1",
  "Interview R2",
  "Final Round",
];
const INTERVIEW_STATUSES = new Set(["Interview R1", "Interview R2", "Final Round"]);
const DAILY_APPLY_TARGET = 3;

// Distinct sound token per notification kind — the app maps this to a unique
// tone/pattern (Web Audio) so users recognize the type by ear.
const SOUND_BY_KIND: Record<string, string> = {
  user_reminder: "chime",
  saved_3d: "ping",
  saved_15d: "ping",
  applied_15d: "knock",
  applied_15d_interview: "cheer",
  auto_ghost_30d: "thud",
  daily_morning: "rise",
  daily_evening_zero: "alert",
  daily_evening_apply_saved: "nudge",
  daily_evening_apply_more: "nudge",
  outreach_target_3d: "ping",
  outreach_target_15d: "ping",
  outreach_sent_3d: "knock",
  outreach_sent_15d: "knock",
};

function localDateKey(date: Date): string {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function addDays(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day) + days * DAY_MS).toISOString().slice(0, 10);
}

function localDayRangeUtc(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1, day) - IST_OFFSET_MS);
  const end = new Date(start.getTime() + DAY_MS);
  return { start, end };
}

async function sendPushWithTimeout(
  subscription: SubRow,
  payload: string,
  timeoutMs = 12_000,
): Promise<PushOutcome> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<PushOutcome>((resolve) => {
    timeoutId = setTimeout(
      () => resolve({ ok: false, endpoint: subscription.endpoint, message: "push_timeout" }),
      timeoutMs,
    );
  });

  const send = webpush
    .sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      },
      payload,
    )
    .then(() => ({ ok: true, endpoint: subscription.endpoint }) as PushOutcome)
    .catch((err: unknown) => {
      const e = err as { statusCode?: number; body?: string; message?: string };
      return {
        ok: false,
        endpoint: subscription.endpoint,
        statusCode: e.statusCode,
        body: e.body,
        message: e.message,
      } as PushOutcome;
    });

  const result = await Promise.race([send, timeout]);
  if (timeoutId) clearTimeout(timeoutId);
  return result;
}

export const Route = createFileRoute("/api/public/hooks/send-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Auth: require a server-only shared secret. The publishable/anon key is
        // NOT acceptable here — it ships in every browser bundle, so anyone could
        // spam pushes and force jobs into Ghosted.
        const expected = process.env.CRON_SECRET;
        if (!expected) {
          console.error("[send-reminders] CRON_SECRET is not configured");
          return new Response("Unauthorized", { status: 401 });
        }
        const authHeader = request.headers.get("authorization") ?? "";
        const provided =
          request.headers.get("x-cron-secret") ??
          (authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "");
        // Constant-time-ish compare
        const a = new TextEncoder().encode(provided);
        const b = new TextEncoder().encode(expected);
        let diff = a.length ^ b.length;
        for (let i = 0; i < Math.max(a.length, b.length); i++) {
          diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
        }
        if (diff !== 0) {
          return new Response("Unauthorized", { status: 401 });
        }

        const vapidPublic = process.env.VAPID_PUBLIC_KEY!;
        const vapidPrivate = process.env.VAPID_PRIVATE_KEY!;
        const vapidSubject = process.env.VAPID_SUBJECT || "mailto:reminders@huntbro.lovable.app";

        webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

        const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");

        const now = new Date();
        const nowIso = now.toISOString();
        const localNow = new Date(now.getTime() + IST_OFFSET_MS);
        const localHour = localNow.getUTCHours();
        const todayKey = localDateKey(now);
        const fifteenDaysAgoKey = addDays(todayKey, -15);
        const threeDaysAgoKey = addDays(todayKey, -3);
        const thirtyDaysAgoKey = addDays(todayKey, -30);
        const todayRange = localDayRangeUtc(todayKey);
        const saved15Range = localDayRangeUtc(fifteenDaysAgoKey);
        const saved3Range = localDayRangeUtc(threeDaysAgoKey);

        // 1) Due follow-up reminders (only reminders the user explicitly set)
        const { data: due } = await admin
          .from("saved_jobs")
          .select("id,user_id,title,company,reminder_at,deadline_at")
          .lte("reminder_at", nowIso)
          .not("reminder_at", "is", null)
          .limit(200);

        // 2) One-time reminders exactly when saved/applied jobs reach day 15.
        const { data: saved15 } = await admin
          .from("saved_jobs")
          .select("id,user_id,title,company,reminder_at,deadline_at")
          .eq("status", "Saved")
          .gte("created_at", saved15Range.start.toISOString())
          .lt("created_at", saved15Range.end.toISOString())
          .limit(500);

        // 2b) Saved jobs sitting 3 days — nudge to apply before they expire.
        const { data: saved3 } = await admin
          .from("saved_jobs")
          .select("id,user_id,title,company,reminder_at,deadline_at")
          .eq("status", "Saved")
          .gte("created_at", saved3Range.start.toISOString())
          .lt("created_at", saved3Range.end.toISOString())
          .limit(500);

        const { data: applied15 } = await admin
          .from("jobs")
          .select("id,user_id,role,company,status,applied_date,updated_at")
          .in("status", ACTIVE_STATUSES)
          .eq("applied_date", fifteenDaysAgoKey)
          .limit(500);

        // 3) Applied jobs at 30+ days move to Ghosted once, then notify once.
        const { data: ghostDue } = await admin
          .from("jobs")
          .select("id,user_id,role,company,status,applied_date,updated_at")
          .eq("status", "Applied")
          .lte("applied_date", thirtyDaysAgoKey)
          .limit(500);

        const ghostRows = (ghostDue ?? []) as JobRow[];
        if (ghostRows.length > 0) {
          await admin
            .from("jobs")
            .update({ status: "Ghosted", updated_at: nowIso })
            .in("id", ghostRows.map((r) => r.id));
        }

        // 5) Outreach targets sitting without any outreach sent — 3d / 15d nudges.
        const { data: targets3 } = await admin
          .from("outreach_targets")
          .select("id,user_id,company,contact_name,contact_title,target_role,status,created_at")
          .gte("created_at", saved3Range.start.toISOString())
          .lt("created_at", saved3Range.end.toISOString())
          .limit(500);
        const { data: targets15 } = await admin
          .from("outreach_targets")
          .select("id,user_id,company,contact_name,contact_title,target_role,status,created_at")
          .gte("created_at", saved15Range.start.toISOString())
          .lt("created_at", saved15Range.end.toISOString())
          .limit(500);

        // 6) Outreach messages sent 3d / 15d ago without a reply.
        const { data: sent3 } = await admin
          .from("outreach_log")
          .select("id,user_id,company,recipient_name,channel,subject,sent_at,reply_at,status")
          .eq("sent_at", threeDaysAgoKey)
          .is("reply_at", null)
          .limit(500);
        const { data: sent15 } = await admin
          .from("outreach_log")
          .select("id,user_id,company,recipient_name,channel,subject,sent_at,reply_at,status")
          .eq("sent_at", fifteenDaysAgoKey)
          .is("reply_at", null)
          .limit(500);

        // Skip target nudges if the user has already messaged that contact.
        const candidateTargetIds = Array.from(
          new Set([
            ...((targets3 ?? []) as { id: string }[]).map((t) => t.id),
            ...((targets15 ?? []) as { id: string }[]).map((t) => t.id),
          ]),
        );
        const messagedTargetIds = new Set<string>();
        if (candidateTargetIds.length > 0) {
          const { data: touched } = await admin
            .from("outreach_log")
            .select("target_id")
            .in("target_id", candidateTargetIds);
          for (const row of (touched ?? []) as { target_id: string | null }[]) {
            if (row.target_id) messagedTargetIds.add(row.target_id);
          }
        }

        type TargetRow = {
          id: string;
          user_id: string;
          company: string | null;
          contact_name: string | null;
          contact_title: string | null;
          target_role: string | null;
          status: string | null;
          created_at: string;
        };
        type SentRow = {
          id: string;
          user_id: string;
          company: string | null;
          recipient_name: string | null;
          channel: string | null;
          subject: string | null;
          sent_at: string | null;
          reply_at: string | null;
          status: string | null;
        };

        type Notice = {
          user_id: string;
          kind:
            | "user_reminder"
            | "saved_3d"
            | "saved_15d"
            | "applied_15d"
            | "applied_15d_interview"
            | "auto_ghost_30d"
            | "daily_morning"
            | "daily_evening_zero"
            | "daily_evening_apply_saved"
            | "daily_evening_apply_more"
            | "outreach_target_3d"
            | "outreach_target_15d"
            | "outreach_sent_3d"
            | "outreach_sent_15d";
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
            kind: "user_reminder",
            ref_id: r.id,
            ref_stamp: r.reminder_at ?? "",
            title: "⏰ Your move.",
            body: r.company ? `${r.title} · ${r.company} — you set this reminder. Go.` : `${r.title} — you set this reminder. Go.`,
            url: "/saved",
          });
        }
        for (const r of (saved15 ?? []) as SavedRow[]) {
          notices.push({
            user_id: r.user_id,
            kind: "saved_15d",
            ref_id: r.id,
            ref_stamp: "15d",
            title: "🪦 15 days saved. Still nothing.",
            body: r.company
              ? `${r.title} @ ${r.company} — apply now or bury it.`
              : `${r.title} — apply now or bury it.`,
            url: "/saved",
          });
        }
        for (const r of (saved3 ?? []) as SavedRow[]) {
          notices.push({
            user_id: r.user_id,
            kind: "saved_3d",
            ref_id: r.id,
            ref_stamp: "3d",
            title: "⚡ 3 days in. Ship it.",
            body: r.company
              ? `${r.title} @ ${r.company} won't apply itself.`
              : `${r.title} won't apply itself.`,
            url: "/saved",
          });
        }
        for (const r of (applied15 ?? []) as JobRow[]) {
          const inInterview = INTERVIEW_STATUSES.has(r.status);
          notices.push({
            user_id: r.user_id,
            kind: inInterview ? "applied_15d_interview" : "applied_15d",
            ref_id: r.id,
            ref_stamp: "15d",
            title: inInterview
              ? `🔥 ${r.status} — how's it going?`
              : "👋 Recruiter ghosting you?",
            body: inInterview
              ? `${r.role} @ ${r.company} — log an update or send a warm check-in today.`
              : `${r.role} @ ${r.company} — 15 days silent. One follow-up can flip it.`,
            url: `/jobs/${r.id}`,
          });
        }
        for (const r of ghostRows) {
          notices.push({
            user_id: r.user_id,
            kind: "auto_ghost_30d",
            ref_id: r.id,
            ref_stamp: "30d",
            title: "👻 Ghosted. Moving on.",
            body: `${r.role} @ ${r.company} — 30 days silent. Filed under Ghosted. Next.`,
            url: `/jobs/${r.id}`,
          });
        }

        // Outreach target nudges (skip if user already messaged that contact).
        const describeTarget = (r: TargetRow) => {
          const who = r.contact_name || r.contact_title || "contact";
          const where = r.company ? ` @ ${r.company}` : "";
          return `${who}${where}`;
        };
        for (const r of (targets3 ?? []) as TargetRow[]) {
          if (messagedTargetIds.has(r.id)) continue;
          notices.push({
            user_id: r.user_id,
            kind: "outreach_target_3d",
            ref_id: r.id,
            ref_stamp: "3d",
            title: "✉️ 3 days. Zero words sent.",
            body: `${describeTarget(r)} is waiting. Send that first line.`,
            url: "/outreach",
          });
        }
        for (const r of (targets15 ?? []) as TargetRow[]) {
          if (messagedTargetIds.has(r.id)) continue;
          notices.push({
            user_id: r.user_id,
            kind: "outreach_target_15d",
            ref_id: r.id,
            ref_stamp: "15d",
            title: "🧊 15 days on ice.",
            body: `${describeTarget(r)} — message them today or archive it.`,
            url: "/outreach",
          });
        }

        // Outreach sent-no-reply nudges.
        const describeSent = (r: SentRow) => {
          const who = r.recipient_name || (r.channel ? `${r.channel} contact` : "contact");
          const where = r.company ? ` @ ${r.company}` : "";
          const subj = r.subject ? ` — "${r.subject}"` : "";
          return `${who}${where}${subj}`;
        };
        for (const r of (sent3 ?? []) as SentRow[]) {
          notices.push({
            user_id: r.user_id,
            kind: "outreach_sent_3d",
            ref_id: r.id,
            ref_stamp: "3d",
            title: "📬 Bump it.",
            body: `${describeSent(r)} — 3 days silent. One line, one reply.`,
            url: "/cold",
          });
        }
        for (const r of (sent15 ?? []) as SentRow[]) {
          notices.push({
            user_id: r.user_id,
            kind: "outreach_sent_15d",
            ref_id: r.id,
            ref_stamp: "15d",
            title: "❄️ Gone cold.",
            body: `${describeSent(r)} — 15 days out. New angle or next lead.`,
            url: "/cold",
          });
        }




        // 4) Daily nudges: 8 AM start message, 8 PM zero-activity summary.
        if (localHour === 8 || localHour === 20) {
          const { data: subUsers } = await admin
            .from("push_subscriptions")
            .select("user_id")
            .limit(5000);
          const subscribedUserIds = Array.from(
            new Set(((subUsers ?? []) as { user_id: string }[]).map((s) => s.user_id)),
          );

          if (localHour === 8) {
            for (const userId of subscribedUserIds) {
              notices.push({
                user_id: userId,
                kind: "daily_morning",
                ref_id: userId,
                ref_stamp: todayKey,
                title: "☀️ New day. New shot.",
                body: "Fire off 3 applications before the world wakes up. Let's go.",
                url: "/jobs/new",
              });
            }
          }

          if (localHour === 20 && subscribedUserIds.length > 0) {
            const { data: todayJobs } = await admin
              .from("jobs")
              .select("user_id")
              .in("user_id", subscribedUserIds)
              .eq("applied_date", todayKey);
            const { data: todaySaved } = await admin
              .from("saved_jobs")
              .select("user_id")
              .in("user_id", subscribedUserIds)
              .gte("created_at", todayRange.start.toISOString())
              .lt("created_at", todayRange.end.toISOString());

            const appliedCounts = new Map<string, number>();
            for (const row of (todayJobs ?? []) as { user_id: string }[]) {
              appliedCounts.set(row.user_id, (appliedCounts.get(row.user_id) ?? 0) + 1);
            }
            const savedCounts = new Map<string, number>();
            for (const row of (todaySaved ?? []) as { user_id: string }[]) {
              savedCounts.set(row.user_id, (savedCounts.get(row.user_id) ?? 0) + 1);
            }

            for (const userId of subscribedUserIds) {
              const applied = appliedCounts.get(userId) ?? 0;
              const saved = savedCounts.get(userId) ?? 0;
              if (applied >= DAILY_APPLY_TARGET) continue; // hit target — no nudge
              if (applied > 0) {
                const remaining = DAILY_APPLY_TARGET - applied;
                notices.push({
                  user_id: userId,
                  kind: "daily_evening_apply_more",
                  ref_id: userId,
                  ref_stamp: todayKey,
                  title: `🎯 ${applied} down. ${remaining} to go.`,
                  body: `Close the day at ${DAILY_APPLY_TARGET}. Momentum > motivation.`,
                  url: "/jobs/new",
                });
              } else if (saved > 0) {
                notices.push({
                  user_id: userId,
                  kind: "daily_evening_apply_saved",
                  ref_id: userId,
                  ref_stamp: todayKey,
                  title: `📌 ${saved} saved. 0 applied.`,
                  body: "Saving isn't shipping. Hit apply on at least one before bed.",
                  url: "/saved",
                });
              } else {
                notices.push({
                  user_id: userId,
                  kind: "daily_evening_zero",
                  ref_id: userId,
                  ref_stamp: todayKey,
                  title: "🚨 Zero today. Fix it.",
                  body: "0 applied. 0 saved. One application in the next hour. That's the deal.",
                  url: "/jobs/new",
                });
              }
            }
          }
        }


        if (notices.length === 0) {
          return Response.json({ ok: true, sent: 0, skipped: 0, ghosted: ghostRows.length });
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
          const logRow: LogRow = {
            user_id: n.user_id,
            kind: n.kind,
            ref_id: n.ref_id,
            ref_stamp: n.ref_stamp,
            title: n.title,
            body: n.body,
            url: n.url,
          };
          if (userSubs.length === 0) {
            logInserts.push(logRow);
            continue;
          }
          const payload = JSON.stringify({
            title: n.title,
            body: n.body,
            url: n.url,
            kind: n.kind,
            sound: SOUND_BY_KIND[n.kind] ?? "chime",
            tag: `${n.kind}-${n.ref_id}-${n.ref_stamp}`,
            icon: "/notification-icon.png",
            badge: "/notification-badge.png",
          });
          const outcomes = await Promise.all(userSubs.map((s) => sendPushWithTimeout(s, payload)));
          let deliveredToAtLeastOneDevice = false;
          for (const outcome of outcomes) {
            if (outcome.ok) {
              sent++;
              deliveredToAtLeastOneDevice = true;
            } else {
              failed++;
              console.error("[send-reminders] push failed", {
                userId: n.user_id,
                kind: n.kind,
                status: outcome.statusCode,
                body: outcome.body,
                message: outcome.message,
                endpoint: outcome.endpoint.slice(0, 80),
              });
              if (outcome.statusCode === 404 || outcome.statusCode === 410) {
                deadEndpoints.push(outcome.endpoint);
              }
            }
          }
          // Do not mark push-backed notices handled until a device accepts them.
          // This prevents “bell-only” daily reminders from blocking later popup retries.
          if (deliveredToAtLeastOneDevice) logInserts.push(logRow);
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
          ghosted: ghostRows.length,
        });
      },
    },
  },
});
