import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  detectKind, domainOf, matchJobId, suggestStatus, suggestEventFromKind,
  type DetectedKind,
} from "@/lib/gmail-shared";

function resolveOrigin(): string {
  const forwardedHost = getRequestHeader("x-forwarded-host") ?? getRequestHeader("host");
  const proto = getRequestHeader("x-forwarded-proto") ?? "https";
  if (!forwardedHost) throw new Error("No host header");
  return `${proto}://${forwardedHost}`;
}

export const getGmailStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as { supabase: any; userId: string };
    const { data } = await supabase
      .from("gmail_connections")
      .select("email,last_sync_at,expires_at")
      .eq("user_id", userId)
      .maybeSingle();
    return {
      configured: !!(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET),
      connected: !!data,
      email: data?.email ?? null,
      last_sync_at: data?.last_sync_at ?? null,
    };
  });

export const startGmailOAuth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { redirectTo?: string }) => d ?? {})
  .handler(async ({ data, context }) => {
    const { oauthConfigured, signState, buildAuthUrl } = await import("@/lib/gmail-oauth.server");
    if (!oauthConfigured()) {
      return { ok: false as const, reason: "not_configured" as const };
    }
    const origin = resolveOrigin();
    const { userId } = context as { userId: string };
    const state = signState(userId, origin, data.redirectTo || "/dashboard?gmail=connected");
    return { ok: true as const, url: buildAuthUrl(origin, state) };
  });

export const disconnectGmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as { supabase: any; userId: string };
    const { error } = await supabase.from("gmail_connections").delete().eq("user_id", userId);
    if (error) throw error;
    return { ok: true };
  });

// Sync: pull recent messages, match to jobs, upsert suggestions.
export const syncGmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as { supabase: any; userId: string };
    const { data: conn, error: cErr } = await supabase
      .from("gmail_connections")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (cErr) throw cErr;
    if (!conn) return { ok: false as const, reason: "not_connected" as const };

    // Refresh token if needed.
    let accessToken = conn.access_token as string;
    if (new Date(conn.expires_at as string).getTime() < Date.now() + 30_000) {
      const { refreshAccessToken } = await import("@/lib/gmail-oauth.server");
      const t = await refreshAccessToken(conn.refresh_token as string);
      accessToken = t.access_token;
      const newExpiry = new Date(Date.now() + (t.expires_in - 60) * 1000).toISOString();
      await supabase.from("gmail_connections").update({
        access_token: accessToken, expires_at: newExpiry,
      }).eq("user_id", userId);
    }

    const gmailHeaders = { Authorization: `Bearer ${accessToken}` };

    // Query: recent Primary category messages, excluding sent.
    const since = conn.last_sync_at
      ? Math.floor(new Date(conn.last_sync_at as string).getTime() / 1000)
      : Math.floor((Date.now() - 30 * 86400_000) / 1000);
    const q = `category:primary -in:sent after:${since}`;
    const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=50&q=${encodeURIComponent(q)}`;
    const listRes = await fetch(listUrl, { headers: gmailHeaders });
    if (!listRes.ok) {
      const body = await listRes.text();
      console.error("[gmail-list]", listRes.status, body);
      const scopeMissing = listRes.status === 403 && /SCOPE_INSUFFICIENT|insufficientPermissions/i.test(body);
      return {
        ok: false as const,
        reason: (scopeMissing ? "scope_missing" : "gmail_error") as "scope_missing" | "gmail_error",
        status: listRes.status,
      };
    }
    const list = (await listRes.json()) as { messages?: { id: string }[] };
    const msgIds = (list.messages ?? []).map((m) => m.id);

    // Skip ones we've already stored.
    let toFetch = msgIds;
    if (msgIds.length) {
      const { data: existing } = await supabase
        .from("email_suggestions")
        .select("gmail_msg_id")
        .in("gmail_msg_id", msgIds);
      const seen = new Set((existing ?? []).map((r: any) => r.gmail_msg_id));
      toFetch = msgIds.filter((id) => !seen.has(id));
    }

    // Load jobs for matching.
    const { data: jobsData } = await supabase
      .from("jobs")
      .select("id,company,url,status")
      .eq("user_id", userId);
    const jobs = (jobsData ?? []) as { id: string; company: string; url: string | null; status: string }[];

    let created = 0;
    for (const id of toFetch.slice(0, 30)) {
      try {
        const mRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
          { headers: gmailHeaders }
        );
        if (!mRes.ok) continue;
        const m = (await mRes.json()) as {
          id: string; threadId: string; snippet: string; internalDate: string;
          payload: { headers: { name: string; value: string }[] };
        };
        const hdr = (n: string) =>
          m.payload.headers.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value ?? "";
        const from = hdr("From");
        const subject = hdr("Subject");
        const snippet = m.snippet ?? "";
        const senderDomain = domainOf(from);
        const kind: DetectedKind | null = detectKind(subject, snippet);
        if (!kind) continue;

        const jobId = matchJobId(senderDomain, subject, snippet, jobs);
        const job = jobs.find((j) => j.id === jobId);
        const suggested_status = job ? suggestStatus(kind, job.status) : null;
        const suggested_event = suggestEventFromKind(kind, subject);

        await supabase.from("email_suggestions").insert({
          user_id: userId,
          job_id: jobId,
          gmail_msg_id: m.id,
          thread_id: m.threadId,
          sender: from.slice(0, 300),
          sender_domain: senderDomain,
          subject: subject.slice(0, 500),
          snippet: snippet.slice(0, 1000),
          received_at: new Date(Number(m.internalDate)).toISOString(),
          detected_kind: kind,
          suggested_status,
          suggested_event,
          status: "pending",
        });
        created++;
      } catch (e) {
        console.error("[gmail-msg]", id, e);
      }
    }

    await supabase.from("gmail_connections").update({
      last_sync_at: new Date().toISOString(),
    }).eq("user_id", userId);

    return { ok: true as const, scanned: msgIds.length, created };
  });

export const resolveSuggestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      action: z.enum(["accept", "dismiss"]),
      applyStatus: z.boolean().default(true),
      applyEvent: z.boolean().default(true),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as { supabase: any; userId: string };
    const { data: sug, error } = await supabase
      .from("email_suggestions").select("*").eq("id", data.id).eq("user_id", userId).maybeSingle();
    if (error) throw error;
    if (!sug) throw new Error("Not found");

    if (data.action === "dismiss") {
      await supabase.from("email_suggestions").update({ status: "dismissed" }).eq("id", data.id);
      return { ok: true };
    }
    // accept
    if (sug.job_id && data.applyEvent && sug.suggested_event) {
      const ev = sug.suggested_event as { kind: string; title: string; body?: string };
      await supabase.from("job_events").insert({
        user_id: userId,
        job_id: sug.job_id,
        kind: ev.kind,
        title: ev.title,
        body: ev.body ?? sug.snippet,
        occurred_at: sug.received_at,
      });
    }
    if (sug.job_id && data.applyStatus && sug.suggested_status) {
      await supabase.from("jobs").update({ status: sug.suggested_status }).eq("id", sug.job_id);
    }
    await supabase.from("email_suggestions").update({ status: "accepted" }).eq("id", data.id);
    return { ok: true };
  });

export const draftFollowup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ jobId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as { supabase: any; userId: string };
    const { data: job } = await supabase
      .from("jobs").select("company,role,notes").eq("id", data.jobId).eq("user_id", userId).maybeSingle();
    if (!job) throw new Error("Job not found");
    const { data: templates } = await supabase
      .from("message_templates").select("subject,body,name")
      .eq("user_id", userId).ilike("name", "%follow%").limit(1);

    const fallbackSubject = `Following up on ${job.role} at ${job.company}`;
    const fallbackBody =
`Hi {name},

Wanted to gently follow up on my application for the ${job.role} role at ${job.company}. I remain very excited about the opportunity and would be glad to share more or answer any questions.

Thanks for your time.

Best,
{yourName}`;
    const t = templates?.[0];
    const subject = (t?.subject ?? fallbackSubject)
      .replaceAll("{company}", job.company).replaceAll("{role}", job.role);
    const body = (t?.body ?? fallbackBody)
      .replaceAll("{company}", job.company).replaceAll("{role}", job.role);
    return { subject, body };
  });
