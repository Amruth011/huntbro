import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type SubRow = { endpoint: string; p256dh: string; auth: string };

export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: { endpoint: string; p256dh: string; auth: string; userAgent?: string }) => {
      if (!data.endpoint || !data.p256dh || !data.auth) throw new Error("Invalid subscription");
      return data;
    },
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("push_subscriptions").upsert(
      {
        user_id: context.userId,
        endpoint: data.endpoint,
        p256dh: data.p256dh,
        auth: data.auth,
        user_agent: data.userAgent ?? null,
        last_used_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deletePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { endpoint: string }) => {
    if (!data.endpoint) throw new Error("Missing endpoint");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", data.endpoint)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const sendTestPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const webpush = (await import("web-push")).default;
    const vapidPublic = process.env.VAPID_PUBLIC_KEY!;
    const vapidPrivate = process.env.VAPID_PRIVATE_KEY!;
    const vapidSubject = process.env.VAPID_SUBJECT || "mailto:reminders@huntbro.lovable.app";
    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

    const { data: subs } = await context.supabase
      .from("push_subscriptions")
      .select("endpoint,p256dh,auth")
      .eq("user_id", context.userId);
    const rows = (subs ?? []) as SubRow[];
    if (rows.length === 0) {
      return { ok: false, sent: 0, failed: 0, reason: "no_subscription" };
    }

    const payload = JSON.stringify({
      title: "Huntbro test notification",
      body: "If you see this pop-up, push notifications are working on this device.",
      url: "/dashboard",
      tag: `test-${Date.now()}`,
      icon: "/notification-icon.png",
      badge: "/notification-badge.png",
    });

    let sent = 0;
    let failed = 0;
    const errors: string[] = [];
    for (const s of rows) {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
        );
        sent++;
      } catch (err: unknown) {
        failed++;
        const e = err as { statusCode?: number; body?: string; message?: string };
        errors.push(`${e.statusCode ?? "?"}: ${e.body ?? e.message ?? "unknown"}`);
      }
    }
    return { ok: sent > 0, sent, failed, subs: rows.length, errors };
  });
