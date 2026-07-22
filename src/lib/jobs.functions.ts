import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ExtractSchema = z.object({ url: z.string().url().max(2000) });

const GATEWAY = "https://connector-gateway.lovable.dev/firecrawl";

async function firecrawlScrape(url: string) {
  const lovableKey = process.env.LOVABLE_API_KEY;
  const fcKey = process.env.FIRECRAWL_API_KEY;
  if (!lovableKey || !fcKey) return null;
  try {
    const r = await fetch(`${GATEWAY}/v2/scrape`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": fcKey,
      },
      body: JSON.stringify({
        url,
        formats: ["markdown"],
        onlyMainContent: true,
        waitFor: 1500,
      }),
    });
    if (!r.ok) {
      console.error("[firecrawl] status", r.status, await r.text().catch(() => ""));
      return null;
    }
    const json = await r.json();
    const data = json?.data ?? json;
    return {
      markdown: (data?.markdown as string) || "",
      title: (data?.metadata?.title as string) || "",
      description: (data?.metadata?.description as string) || "",
      sourceURL: (data?.metadata?.sourceURL as string) || url,
    };
  } catch (e) {
    console.error("[firecrawl] failed", e);
    return null;
  }
}

export const extractJobFromUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ExtractSchema.parse(d))
  .handler(async ({ data, context }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) return { ok: false as const, error: "AI gateway not configured" };

    try {
      const { checkAndBumpUsage } = await import("@/lib/rate-limit.server");
      await checkAndBumpUsage(context.userId, "ai_extract");
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }

    let host = "";
    let source = "Other";
    try {
      host = new URL(data.url).hostname.toLowerCase();
      if (host.includes("linkedin")) source = "LinkedIn";
      else if (host.includes("naukri")) source = "Naukri";
      else if (host.includes("indeed")) source = "Indeed";
      else source = "Company Site";
    } catch {}

    const scraped = await firecrawlScrape(data.url);
    const scrapeCtx = scraped
      ? `TITLE: ${scraped.title}\nDESCRIPTION: ${scraped.description}\n\nCONTENT:\n${scraped.markdown.slice(0, 8000)}`
      : "(scrape failed — infer from URL only)";

    const prompt = `Extract job posting details. Return STRICT JSON with keys: role, company, location, job_type (one of: Full-time, Part-time, Contract, Internship, or ""). Use "" for unknown. Infer company from hostname/URL slug if needed.

URL: ${data.url}
HOST: ${host}

${scrapeCtx}`;

    try {
      const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [
            { role: "system", content: "You extract structured job data. Reply with valid JSON only." },
            { role: "user", content: prompt },
          ],
          response_format: { type: "json_object" },
        }),
      });
      if (r.status === 429) return { ok: false as const, error: "Rate limit reached. Try again in a moment." };
      if (r.status === 402) return { ok: false as const, error: "AI credits exhausted." };
      if (!r.ok) return { ok: false as const, error: `AI error (${r.status})` };

      const json = await r.json();
      const content = json?.choices?.[0]?.message?.content ?? "{}";
      const parsed = JSON.parse(content);
      const role = String(parsed.role ?? "");
      const company = String(parsed.company ?? "");
      if (!role && !company) {
        return { ok: false as const, error: "Could not extract job details. The page may require login. Try filling manually." };
      }
      return {
        ok: true as const,
        data: {
          role,
          company,
          location: String(parsed.location ?? ""),
          job_type: String(parsed.job_type ?? ""),
          source,
          url: data.url,
        },
      };
    } catch (e) {
      console.error("AI extract failed", e);
      return { ok: false as const, error: "AI extraction failed" };
    }
  });
