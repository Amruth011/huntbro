// Server-only Gmail OAuth helpers. Never import from client code.
import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GMAIL_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
];

export function oauthConfigured(): boolean {
  return !!(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET);
}

export function callbackUrl(origin: string): string {
  return `${origin.replace(/\/$/, "")}/api/public/gmail/callback`;
}

function stateSecret(): string {
  const s = process.env.GMAIL_OAUTH_STATE_SECRET;
  if (!s) throw new Error("GMAIL_OAUTH_STATE_SECRET not set");
  return s;
}

export function signState(userId: string, origin: string, redirectTo: string): string {
  const payload = { u: userId, o: origin, r: redirectTo, e: Date.now() + 10 * 60 * 1000 };
  const json = JSON.stringify(payload);
  const b64 = Buffer.from(json).toString("base64url");
  const sig = createHmac("sha256", stateSecret()).update(b64).digest("base64url");
  return `${b64}.${sig}`;
}

export function verifyState(state: string): { userId: string; origin: string; redirectTo: string } | null {
  const [b64, sig] = state.split(".");
  if (!b64 || !sig) return null;
  const expected = createHmac("sha256", stateSecret()).update(b64).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(b64, "base64url").toString("utf8")) as {
      u: string; o: string; r: string; e: number;
    };
    if (Date.now() > p.e) return null;
    return { userId: p.u, origin: p.o, redirectTo: p.r };
  } catch {
    return null;
  }
}

export function buildAuthUrl(origin: string, state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_OAUTH_CLIENT_ID!,
    redirect_uri: callbackUrl(origin),
    response_type: "code",
    scope: GMAIL_SCOPES.join(" "),
    access_type: "offline",
    include_granted_scopes: "true",
    prompt: "consent",
    state,
  });
  return `${AUTH_URL}?${params.toString()}`;
}

export async function exchangeCode(code: string, origin: string): Promise<{
  access_token: string; refresh_token: string; expires_in: number; scope: string;
}> {
  const body = new URLSearchParams({
    code,
    client_id: process.env.GOOGLE_OAUTH_CLIENT_ID!,
    client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET!,
    redirect_uri: callbackUrl(origin),
    grant_type: "authorization_code",
  });
  const r = await fetch(TOKEN_URL, { method: "POST", body });
  if (!r.ok) throw new Error(`Token exchange failed: ${r.status} ${await r.text()}`);
  return r.json();
}

export async function refreshAccessToken(refreshToken: string): Promise<{ access_token: string; expires_in: number }> {
  const body = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: process.env.GOOGLE_OAUTH_CLIENT_ID!,
    client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET!,
    grant_type: "refresh_token",
  });
  const r = await fetch(TOKEN_URL, { method: "POST", body });
  if (!r.ok) throw new Error(`Token refresh failed: ${r.status} ${await r.text()}`);
  return r.json();
}

export async function fetchUserinfo(accessToken: string): Promise<{ email: string }> {
  const r = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!r.ok) throw new Error(`userinfo failed: ${r.status}`);
  return r.json();
}
