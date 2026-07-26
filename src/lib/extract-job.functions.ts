import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ExtractedJob = {
  role: string | null;
  company: string | null;
  location: string | null;
  work_mode: string | null;
  notes: string | null;
  url: string | null;
};

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchPageText(url: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      redirect: "follow",
    });
    if (!res.ok) return "";
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("text/html") && !ct.includes("xml") && !ct.includes("json")) return "";
    const buf = await res.arrayBuffer();
    const html = new TextDecoder("utf-8", { fatal: false }).decode(
      new Uint8Array(buf, 0, Math.min(buf.byteLength, 600_000)),
    );
    return stripHtml(html).slice(0, 14_000);
  } catch {
    return "";
  } finally {
    clearTimeout(timeout);
  }
}


function parseJsonLoose(text: string): Record<string, unknown> | null {
  try {
    return JSON.parse(text);
  } catch {
    // try to find first {...}
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]);
    } catch {
      return null;
    }
  }
}

function pickString(obj: Record<string, unknown>, key: string): string | null {
  const v = obj[key];
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length > 0 && t.toLowerCase() !== "null" && t.toLowerCase() !== "unknown" ? t : null;
}

export const extractJobFromInput = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { url?: string; text?: string }) => {
    const url = typeof data?.url === "string" ? data.url.trim() : "";
    const text = typeof data?.text === "string" ? data.text.trim() : "";
    if (!url && !text) throw new Error("Provide a job URL or paste the job description");
    if (url) {
      try {
        new URL(url);
      } catch {
        throw new Error("Invalid URL");
      }
      if (url.length > 2048) throw new Error("URL too long");
    }
    if (text.length > 20_000) throw new Error("Text too long");
    return { url: url || undefined, text: text || undefined };
  })
  .handler(async ({ data, context }): Promise<ExtractedJob> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("AI is not configured");

    const { checkAndBumpUsage, logAgentRun } = await import("@/lib/rate-limit.server");
    await checkAndBumpUsage(context.userId, "ai_extract");
    const startedAt = Date.now();

    let pageText = data.text ?? "";
    if (data.url && !pageText) {
      pageText = await fetchPageText(data.url);
    }
    // If we have neither text nor URL, fail. With just a URL we still try
    // AI extraction from the URL slug/host (works for Workday, Greenhouse, Lever, etc.)
    if (!pageText && !data.url) {
      throw new Error("Paste a job link or the job description");
    }

    const system =
      "You extract structured job posting details. Reply with ONLY a compact JSON object: " +
      `{"role": string|null, "company": string|null, "location": string|null, "work_mode": "Remote"|"Hybrid"|"Onsite"|null, "notes": string|null}. ` +
      "role = the job title. company = the hiring company name (not the job board like LinkedIn/Workday/Greenhouse). " +
      "location = city/region if mentioned (leave the location as the place even if remote). " +
      "work_mode = one of Remote, Hybrid, Onsite based on the posting (WFH/fully remote → Remote; in-office/on-site → Onsite; mix → Hybrid). Use null if unclear. " +
      "notes = 1-2 short sentences summarizing seniority, stack, or key requirements. " +
      "If CONTENT is empty or unhelpful, infer role and company from the URL slug and host " +
      "(e.g. company.wd3.myworkdayjobs.com → company name; '/Junior-AI-Developer_R1125419' → 'Junior AI Developer'). " +
      "Use null only when truly unknown. Never wrap in markdown or prose.";

    const userMsg = [
      data.url ? `URL: ${data.url}` : "",
      pageText ? `CONTENT:\n${pageText}` : "CONTENT: (page could not be read — infer from URL)",
    ]
      .filter(Boolean)
      .join("\n\n");


    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": apiKey,
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: system },
          { role: "user", content: userMsg },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (res.status === 429) throw new Error("AI is busy, try again in a moment");
    if (res.status === 402) throw new Error("AI credits exhausted. Add credits in Settings.");
    if (!res.ok) {
      throw new Error(`AI extraction failed (${res.status})`);
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content ?? "";
    const parsed = parseJsonLoose(content);
    if (!parsed) throw new Error("AI returned an unreadable response");

    const rawMode = pickString(parsed, "work_mode");
    const normMode =
      rawMode && ["remote", "hybrid", "onsite"].includes(rawMode.toLowerCase())
        ? rawMode[0].toUpperCase() + rawMode.slice(1).toLowerCase()
        : null;
    const result: ExtractedJob = {
      role: pickString(parsed, "role"),
      company: pickString(parsed, "company"),
      location: pickString(parsed, "location"),
      work_mode: normMode,
      notes: pickString(parsed, "notes"),
      url: data.url ?? null,
    };
    void logAgentRun({
      userId: context.userId,
      agent: "extract",
      action: data.url ? "url" : "text",
      status: "ok",
      input: { url: data.url ?? null, hasText: !!data.text },
      output: { role: result.role, company: result.company },
      durationMs: Date.now() - startedAt,
    });
    return result;
  });
