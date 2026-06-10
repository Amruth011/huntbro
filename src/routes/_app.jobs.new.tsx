import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { JobForm, emptyJob, type JobFormData } from "@/components/JobForm";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/jobs/new")({
  head: () => ({
    meta: [
      { title: "Add job — Huntbro" },
      { name: "description", content: "Add a new job application." },
    ],
  }),
  component: NewJob,
});

function NewJob() {
  const { user } = useAuth();
  const navigate = useNavigate();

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
    } as any;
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
          Enter the job details manually and save them to your dashboard.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <JobForm
          initial={emptyJob()}
          onSubmit={save}
          submitLabel="Save job"
          resumes={resumes}
          coverLetters={coverLetters}
        />
      </div>
    </div>
  );
}
