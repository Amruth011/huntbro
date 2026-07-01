import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/gmail/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { verifyState, exchangeCode, fetchUserinfo } = await import("@/lib/gmail-oauth.server");
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const err = url.searchParams.get("error");
        if (err) return htmlRedirect("/dashboard?gmail=error&reason=" + encodeURIComponent(err));
        if (!code || !state) return htmlRedirect("/dashboard?gmail=error&reason=missing_params");

        const parsed = verifyState(state);
        if (!parsed) return htmlRedirect("/dashboard?gmail=error&reason=bad_state");

        try {
          const tok = await exchangeCode(code, parsed.origin);
          const info = await fetchUserinfo(tok.access_token);
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const expiresAt = new Date(Date.now() + (tok.expires_in - 60) * 1000).toISOString();
          const { error } = await supabaseAdmin.from("gmail_connections").upsert({
            user_id: parsed.userId,
            email: info.email,
            access_token: tok.access_token,
            refresh_token: tok.refresh_token,
            expires_at: expiresAt,
            scope: tok.scope,
          });
          if (error) throw error;
          return htmlRedirect(parsed.redirectTo || "/dashboard?gmail=connected");
        } catch (e) {
          console.error("[gmail-callback]", e);
          return htmlRedirect("/dashboard?gmail=error&reason=exchange_failed");
        }
      },
    },
  },
});

function htmlRedirect(to: string) {
  return new Response(
    `<!doctype html><meta http-equiv="refresh" content="0;url=${to}"><script>location.replace(${JSON.stringify(to)})</script>`,
    { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
