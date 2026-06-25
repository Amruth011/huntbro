import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { JOB_TYPES, SOURCES, STATUSES, type Job } from "@/lib/jobs-shared";
import { OpportunityDashboard, type Opportunity } from "@/components/OpportunityDashboard";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Huntbro" },
      { name: "description", content: "Track all your opportunities in one place." },
    ],
  }),
  component: DashboardRoute,
  errorComponent: () => (
    <div className="mx-auto max-w-7xl p-6">
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center">
        <p className="font-medium text-destructive">Error loading opportunities</p>
        <p className="mt-1 text-sm text-muted-foreground">Please refresh the page or try again later.</p>
      </div>
    </div>
  ),
});

const opportunitySchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(140, "Title is too long"),
  url: z
    .string()
    .trim()
    .max(2000, "URL is too long")
    .url("Enter a valid URL like https://example.com/job")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  category: z.string().optional(),
  source: z.string().optional(),
  status: z.string().min(1),
});

function jobToOpportunity(j: Job): Opportunity {
  const title = j.company ? `${j.role} @ ${j.company}` : j.role;
  return {
    id: j.id,
    title,
    url: j.url,
    source: j.source,
    status: j.status,
    category: j.job_type,
    created_at: j.created_at,
  };
}

function DashboardRoute() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const { data: jobs = [], isLoading, error } = useQuery({
    queryKey: ["jobs", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("jobs")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Job[];
    },
  });

  const opportunities = useMemo(() => jobs.map(jobToOpportunity), [jobs]);

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ title: "", url: "", category: "Full-time", source: "Other", status: "Applied" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const addMutation = useMutation({
    mutationFn: async (payload: z.infer<typeof opportunitySchema>) => {
      const [role, ...rest] = payload.title.split("@").map((s) => s.trim());
      const company = rest.join(" @ ") || "—";
      const { error } = await supabase.from("jobs").insert({
        user_id: user!.id,
        role: role || payload.title,
        company,
        url: payload.url ?? null,
        source: payload.source ?? null,
        status: payload.status,
        job_type: payload.category ?? null,
        applied_date: new Date().toISOString().slice(0, 10),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Opportunity added");
      setAddOpen(false);
      setForm({ title: "", url: "", category: "Full-time", source: "Other", status: "Applied" });
      setErrors({});
      qc.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed to add"),
  });

  const handleSubmit = () => {
    const result = opportunitySchema.safeParse(form);
    if (!result.success) {
      const map: Record<string, string> = {};
      for (const issue of result.error.issues) {
        map[issue.path[0] as string] = issue.message;
      }
      setErrors(map);
      return;
    }
    setErrors({});
    addMutation.mutate(result.data);
  };

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("jobs").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Deleted");
      qc.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed to delete"),
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Track every opportunity in one place.</p>
      </header>

      <OpportunityDashboard
        opportunities={opportunities}
        isLoading={isLoading}
        error={error}
        onAddClick={() => setAddOpen(true)}
        onEdit={(id) => navigate({ to: "/jobs/$id", params: { id } })}
        onDelete={(id) => {
          if (confirm("Delete this opportunity?")) deleteMutation.mutate(id);
        }}
      />

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New opportunity</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="title">Title <span className="text-destructive">*</span></Label>
              <Input
                id="title"
                value={form.title}
                placeholder="Software Engineer @ Acme"
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                aria-invalid={!!errors.title}
              />
              {errors.title && <p className="mt-1 text-xs text-destructive">{errors.title}</p>}
            </div>
            <div>
              <Label htmlFor="url">URL</Label>
              <Input
                id="url"
                value={form.url}
                placeholder="https://…"
                onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
                aria-invalid={!!errors.url}
              />
              {errors.url && <p className="mt-1 text-xs text-destructive">{errors.url}</p>}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {JOB_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Source</Label>
                <Select value={form.source} onValueChange={(v) => setForm((f) => ({ ...f, source: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SOURCES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={addMutation.isPending}>
              {addMutation.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
