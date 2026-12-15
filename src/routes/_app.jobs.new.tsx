import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { z } from "zod";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { JobForm, emptyJob, type JobFormData } from "@/components/JobForm";
import { extractJobFromInput } from "@/lib/extract-job.functions";
import { normalizeRoleKey, normalizeCompanyKey } from "@/lib/job-keys";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Sparkles, Loader2, Bookmark, Plus } from "lucide-react";
import { toast } from "sonner";
import { outreachApplication } from "@/lib/outreach-application";
import { markRoutine } from "@/lib/daily-routine";

const searchSchema = z.object({
  url: z.string().optional(),
  title: z.string().optional(),
  text: z.string().optional(),
  outreach: z.string().optional(),
  cold: z.string().optional(),
});

export const Route = createFileRoute("/_app/jobs/new")({
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <RouteNotFound />,
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { property: "og:title", content: "Add job — Huntbro" },
      { property: "og:description", content: "Add a new job application." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Add job — Huntbro" },
      { name: "description", content: "Add a new job application." },
    ],
  }),
  component: NewJob,
});

function parseTitle(raw: string): { role: string; company: string } {
  let t = raw.replace(/\s*[\|·—–]\s*(LinkedIn|Indeed|Naukri|Glassdoor|Wellfound|AngelList|Monster|Foundit|Hirist).*$/i, "");
  t = t.replace(/\s+hiring\s+/i, " - ");
  const sep = t.match(/^(.+?)\s+(?:at|@|[-–—|])\s+(.+)$/);
  if (sep) return { role: sep[1].trim(), company: sep[2].trim() };
  return { role: t.trim(), company: "" };
}

function normalizeUrl(u: string): string {
  const t = u.trim();
  if (!t) return "";
  if (/^https?:\/\//i.test(t)) return t;
  return `https://${t}`;
}

function inferSource(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("linkedin")) return "LinkedIn";
    if (host.includes("naukri")) return "Naukri";
    if (host.includes("indeed")) return "Indeed";
    if (host.includes("wellfound") || host.includes("angel")) return "Wellfound";
    if (host.includes("glassdoor")) return "Glassdoor";
  } catch { /* ignore */ }
  return "";
}

function NewJob() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const extract = useServerFn(extractJobFromInput);

  const [prefill, setPrefill] = useState<JobFormData>(() => {
    const base = emptyJob();
    const incomingUrl = search.url || (search.text && /^https?:\/\//i.test(search.text) ? search.text : "");
    if (incomingUrl) {
      base.url = incomingUrl;
      base.source = inferSource(incomingUrl);
    }
    if (search.title) {
      const { role, company } = parseTitle(search.title);
      base.role = role;
      base.company = company;
    }
    return base;
  });
  const [formKey, setFormKey] = useState(0);
  const [aiInput, setAiInput] = useState(search.url || "");
  const [pendingSave, setPendingSave] = useState<JobFormData | null>(null);
  const [dupeMatch, setDupeMatch] = useState<{ id: string; role: string; company: string; status: string } | null>(null);

  const hasOutreach = !!(search.outreach || search.cold);
  const draft = useQuery({
    queryKey: ["outreach-application", user?.id, search.outreach, search.cold],
    enabled: !!user && hasOutreach,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
    queryFn: async () => {
      if (!user) throw new Error("Not signed in");
      if (search.outreach && search.cold) throw new Error("Select one outreach entry");
      if (search.cold) {
        const { data: message, error } = await supabase.from("outreach_log").select("*").eq("id", search.cold).eq("user_id", user.id).single();
        if (error || !message) throw new Error("This cold message is no longer available");
        let contact = null;
        if (message.target_id) {
          const result = await supabase.from("outreach_targets").select("*").eq("id", message.target_id).eq("user_id", user.id).maybeSingle();
          if (result.error) throw new Error("Couldn't load the linked contact");
          contact = result.data;
        }
        return outreachApplication(contact, message);
      }
      const { data: contact, error } = await supabase.from("outreach_targets").select("*").eq("id", search.outreach!).eq("user_id", user.id).single();
      if (error || !contact) throw new Error("This contact is no longer available");
      return outreachApplication(contact, null);
    },
  });
  useEffect(() => {
    if (!draft.data) return;
    setPrefill({ ...emptyJob(), ...draft.data });
    setFormKey((key) => key + 1);
  }, [draft.data]);

  const autofill = useMutation({
    mutationFn: async () => {
      const raw = aiInput.trim();
      if (!raw) throw new Error("Paste a job link or description first");
      const looksLikeUrl = /^https?:\/\//i.test(raw) || /^[\w-]+(\.[\w-]+)+\//.test(raw);
      const payload = looksLikeUrl ? { url: normalizeUrl(raw) } : { text: raw };
      return await extract({ data: payload });
    },
    onSuccess: (out) => {
      setPrefill((prev) => {
        const next: JobFormData = { ...prev };
        if (out.role) next.role = out.role;
        if (out.company) next.company = out.company;
        if (out.location && !next.location) next.location = out.location;
        if (out.work_mode && !next.work_mode) next.work_mode = out.work_mode;
        if (out.url && !next.url) {
          next.url = out.url;
          if (!next.source) next.source = inferSource(out.url);
        }
        if (out.notes && !next.notes) next.notes = out.notes;
        return next;
      });
      setFormKey((k) => k + 1);
      toast.success("Filled in from AI — review and save");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Auto-run extraction if a URL was passed in (e.g. share target), without blocking the form
  useEffect(() => {
    if (search.url && !hasOutreach && !autofill.isPending) {
      autofill.mutate();
    }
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

  const doInsert = async (f: JobFormData) => {
    if (!user) return;
    const payload = {
      user_id: user.id,
      role: f.role,
      company: f.company,
      location: f.location || null,
      job_type: f.job_type || null,
      work_mode: f.work_mode || null,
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
    markRoutine("pipeline");
    toast.success("Job added");
    navigate({ to: "/dashboard" });
  };

  const save = async (f: JobFormData) => {
    if (!user) return;
    // Duplicate check: same role + company already tracked
    const roleKey = normalizeRoleKey(f.role);
    const companyKey = normalizeCompanyKey(f.company);
    if (roleKey && companyKey) {
      const { data: existing, error } = await supabase
        .from("jobs")
        .select("id,role,company,status")
        .eq("user_id", user.id);
      if (!error && existing) {
        const match = existing.find(
          (j) => normalizeRoleKey(j.role) === roleKey && normalizeCompanyKey(j.company) === companyKey
        );
        if (match) {
          setDupeMatch({ id: match.id, role: match.role, company: match.company, status: match.status });
          setPendingSave(f);
          return;
        }
      }
    }
    await doInsert(f);
  };

  const saveForLater = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not signed in");
      const title = (prefill.role || search.title || "Untitled").trim();
      const { error } = await supabase.from("saved_jobs").insert({
        user_id: user.id,
        title,
        company: prefill.company || null,
        url: prefill.url || null,
        notes: prefill.notes || null,
        status: "Saved",
        priority: "Medium",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Saved for later");
      navigate({ to: "/saved" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (hasOutreach && draft.isPending) return <p role="status">Loading outreach draft…</p>;
  if (hasOutreach && draft.isError) return <div role="alert" className="space-y-3"><p>Couldn't load this outreach entry. It may have been removed.</p><Button onClick={() => { void draft.refetch(); }}>Try again</Button><Button variant="outline" onClick={() => navigate({ to: search.cold ? "/cold" : "/outreach" })}>Back to outreach</Button></div>;

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Plus className="h-6 w-6 text-primary" /> Add a job
          </h1>
          <p className="text-sm text-muted-foreground">
            Paste a job link or description and let AI fill in the basics — then pick your resume and status.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => saveForLater.mutate()}
          disabled={saveForLater.isPending}
        >
          {saveForLater.isPending ? (
            <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving…</>
          ) : (
            <><Bookmark className="h-4 w-4 mr-2" /> Save for later instead</>
          )}
        </Button>
      </div>

      {hasOutreach && <p className="rounded-lg border border-border bg-card p-3 text-sm">Draft from outreach — review the role, stage and applied date before saving. Nothing has been added yet; the original outreach entry stays unchanged.</p>}

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="mb-4 rounded-lg border border-dashed border-primary/40 bg-primary/5 p-3">
          <Label className="flex items-center gap-1.5 text-xs font-medium text-primary">
            <Sparkles className="h-3.5 w-3.5" /> Auto-fill with AI
          </Label>
          <p className="mt-1 text-xs text-muted-foreground">
            Paste a job link or the full job description — AI fills role, company and notes for you.
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Textarea
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              placeholder="https://company.com/careers/123  —  or paste job description text"
              className="min-h-[44px] sm:min-h-0 sm:h-10 flex-1"
            />
            <Button
              type="button"
              onClick={() => autofill.mutate()}
              disabled={autofill.isPending || !aiInput.trim()}
              className="shrink-0"
            >
              <Sparkles className="h-4 w-4" /> {autofill.isPending ? "Reading…" : "Auto-fill"}
            </Button>
          </div>
        </div>
        <JobForm
          key={formKey}
          initial={prefill}
          onSubmit={save}
          submitLabel="Save job"
          resumes={resumes}
          coverLetters={coverLetters}
        />
      </div>

      <AlertDialog open={!!pendingSave} onOpenChange={(open) => { if (!open) { setPendingSave(null); setDupeMatch(null); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Possible duplicate</AlertDialogTitle>
            <AlertDialogDescription>
              You already track{" "}
              <span className="font-medium text-foreground">
                {dupeMatch?.role} at {dupeMatch?.company}
              </span>{" "}
              (status: {dupeMatch?.status}). Update that existing entry, or save this as a separate application?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="sm:flex-col sm:items-stretch sm:space-x-0">
            <AlertDialogAction
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={() => {
                const id = dupeMatch?.id;
                setPendingSave(null);
                setDupeMatch(null);
                if (id) navigate({ to: "/jobs/$id", params: { id } });
              }}
            >
              Update existing job
            </AlertDialogAction>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2">
              <AlertDialogCancel autoFocus>Cancel (recommended)</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={async () => {
                  const f = pendingSave;
                  setPendingSave(null);
                  setDupeMatch(null);
                  if (f) await doInsert(f);
                }}
              >
                Save duplicate anyway
              </AlertDialogAction>
            </div>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
