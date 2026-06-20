import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { JobForm, emptyJob, type JobFormData } from "@/components/JobForm";
import { scrapeJob } from "@/lib/scrape-job.functions";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const searchSchema = z.object({
  url: z.string().optional(),
  title: z.string().optional(),
  text: z.string().optional(),
});

export const Route = createFileRoute("/_app/jobs/new")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Add job — Huntbro" },
      { name: "description", content: "Add a new job application." },
    ],
  }),
  component: NewJob,
});

// Parse a job-page title like "Senior Engineer - Acme | LinkedIn" → role + company
function parseTitle(raw: string): { role: string; company: string } {
  // strip trailing " | Site" or " — Site"
  let t = raw.replace(/\s*[\|·—–]\s*(LinkedIn|Indeed|Naukri|Glassdoor|Wellfound|AngelList|Monster|Foundit|Hirist).*$/i, "");
  t = t.replace(/\s+hiring\s+/i, " - ");
  const sep = t.match(/^(.+?)\s+(?:at|@|[-–—|])\s+(.+)$/);
  if (sep) return { role: sep[1].trim(), company: sep[2].trim() };
  return { role: t.trim(), company: "" };
}

function NewJob() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [prefill, setPrefill] = useState<JobFormData | null>(null);
  const [scraping, setScraping] = useState(false);

  useEffect(() => {
    const incomingUrl = search.url || (search.text && /^https?:\/\//i.test(search.text) ? search.text : "");
    if (!incomingUrl && !search.title) {
      setPrefill(emptyJob());
      return;
    }
    const base = emptyJob();
    base.url = incomingUrl || "";
    if (search.title) {
      const { role, company } = parseTitle(search.title);
      base.role = role;
      base.company = company;
    }
    if (!incomingUrl) {
      setPrefill(base);
      return;
    }
    setScraping(true);
    scrapeJob({ data: { url: incomingUrl } })
      .then((res) => {
        if (!base.role && res.title) {
          const { role, company } = parseTitle(res.title);
          base.role = role;
          if (!base.company) base.company = company;
        }
        if (!base.company && res.site) base.company = res.site;
        if (res.description && !base.notes) base.notes = res.description.slice(0, 500);
        // infer source from hostname
        try {
          const host = new URL(incomingUrl).hostname.toLowerCase();
          if (host.includes("linkedin")) base.source = "LinkedIn";
          else if (host.includes("naukri")) base.source = "Naukri";
          else if (host.includes("indeed")) base.source = "Indeed";
          else if (host.includes("wellfound") || host.includes("angel")) base.source = "Wellfound";
          else if (host.includes("glassdoor")) base.source = "Glassdoor";
        } catch {}
        setPrefill(base);
      })
      .catch(() => setPrefill(base))
      .finally(() => setScraping(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { data: docs = [] } = useQuery({
    queryKey: ["resumes", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resumes")
        .select("id,name,kind,file_name")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as { id: string; name: string; kind: string; file_name: string | null }[];
    },
    enabled: !!user,
  });
  const resumes = docs.filter((d) => d.kind === "resume");
  const coverLetters = docs.filter((d) => d.kind === "cover_letter");

  const save = async (f: JobFormData) => {
    if (!user) return;
    const payload = {
      user_id: user.id,
      role: f.role,
      company: f.company,
      location: f.location || null,
      job_type: f.job_type || null,
      url: f.url || null,
      status: f.status,
      applied_date: f.applied_date,
      resume_id: f.resume_id || null,
      resume_version: f.resume_version || null,
      cover_letter_id: f.cover_letter_id || null,
      cover_letter_version: f.cover_letter_version || null,
      notes: f.notes || null,
      source: f.source || null,
      level: f.level || null,
      ctc_currency: f.ctc_currency || null,
      ctc_period: f.ctc_period || "Annual",
      expected_ctc: f.expected_ctc ? Number(f.expected_ctc) : null,
      expected_ctc_max: f.expected_ctc_max ? Number(f.expected_ctc_max) : null,
      offered_ctc: f.offered_ctc ? Number(f.offered_ctc) : null,
      offered_ctc_max: f.offered_ctc_max ? Number(f.offered_ctc_max) : null,
      jd_text: f.jd_text || null,
      jd_file_path: f.jd_file_path || null,
      jd_file_name: f.jd_file_name || null,

    };
    const { error } = await supabase.from("jobs").insert(payload);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Job added");
    navigate({ to: "/dashboard" });
  };

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <div>
        <h1 className="text-2xl font-semibold">Add a job</h1>
        <p className="text-sm text-muted-foreground">
          Enter the job details manually, paste a link, or share to Huntbro from your phone.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        {scraping || !prefill ? (
          <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Fetching job details from link…
          </div>
        ) : (
          <JobForm
            initial={prefill}
            onSubmit={save}
            submitLabel="Save job"
            resumes={resumes}
            coverLetters={coverLetters}
          />
        )}
      </div>
    </div>
  );
}
