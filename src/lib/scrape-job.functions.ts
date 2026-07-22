import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ScrapedJob = {
  url: string;
  title: string | null;
  site: string | null;
  description: string | null;
};

function pick(html: string, re: RegExp): string | null {
  const m = html.match(re);
  if (!m) return null;
  return decodeEntities(m[1].trim());
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

export const scrapeJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { url: string }) => {
    if (!data?.url || typeof data.url !== "string") throw new Error("url required");
    try {
      new URL(data.url);
    } catch {
      throw new Error("invalid url");
    }
    if (data.url.length > 2048) throw new Error("url too long");
    return data;
  })
  .handler(async ({ data, context }): Promise<ScrapedJob> => {
    const { checkAndBumpUsage } = await import("@/lib/rate-limit.server");
    await checkAndBumpUsage(context.userId, "ai_scrape");
    const fallback: ScrapedJob = { url: data.url, title: null, site: null, description: null };
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(data.url, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; HuntbroBot/1.0; +https://huntbro.lovable.app)",
          Accept: "text/html,application/xhtml+xml",
        },
        redirect: "follow",
      });
      clearTimeout(timeout);
      if (!res.ok) return fallback;
      const ct = res.headers.get("content-type") || "";
      if (!ct.includes("text/html") && !ct.includes("xml")) return fallback;
      const buf = await res.arrayBuffer();
      // Cap to first 256KB
      const html = new TextDecoder("utf-8", { fatal: false }).decode(
        new Uint8Array(buf, 0, Math.min(buf.byteLength, 256_000)),
      );

      const ogTitle =
        pick(html, /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
        pick(html, /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
      const twTitle = pick(
        html,
        /<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i,
      );
      const docTitle = pick(html, /<title[^>]*>([^<]+)<\/title>/i);
      const ogSite = pick(
        html,
        /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i,
      );
      const ogDesc =
        pick(html, /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
        pick(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);

      return {
        url: data.url,
        title: ogTitle || twTitle || docTitle,
        site: ogSite || new URL(data.url).hostname.replace(/^www\./, ""),
        description: ogDesc,
      };
    } catch {
      return fallback;
    }
  });
