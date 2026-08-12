import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STATUSES, JOB_TYPES, WORK_MODES, CTC_PERIODS } from "@/lib/jobs-shared";
import { useSourceOptions } from "@/lib/use-source-options";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { Upload, Loader2, Paperclip, Sparkles } from "lucide-react";
import { suggestResumes } from "@/lib/resume-suggest";
import { getCompleteness } from "@/lib/job-completeness";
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


export type JobFormData = {
  role: string;
  company: string;
  location: string;
  job_type: string;
  work_mode: string;
  url: string;
  status: string;
  applied_date: string;
  resume_id: string;
  resume_version: string;
  cover_letter_id: string;
  cover_letter_version: string;
  notes: string;
  source: string;
  level: string;
  ctc_currency: string;
  ctc_period: string;
  expected_ctc: string;
  expected_ctc_max: string;
  offered_ctc: string;
  offered_ctc_max: string;
  jd_text: string;
  jd_file_path: string;
  jd_file_name: string;
};

export const emptyJob = (): JobFormData => ({
  role: "",
  company: "",
  location: "",
  job_type: "",
  work_mode: "",
  url: "",
  status: "Applied",
  applied_date: new Date().toISOString().slice(0, 10),
  resume_id: "",
  resume_version: "",
  cover_letter_id: "",
  cover_letter_version: "",
  notes: "",
  source: "",
  level: "",
  ctc_currency: "INR",
  ctc_period: "Annual",
  expected_ctc: "",
  expected_ctc_max: "",
  offered_ctc: "",
  offered_ctc_max: "",
  jd_text: "",
  jd_file_path: "",
  jd_file_name: "",
});


export const LEVELS = [
  "Intern",
  "Junior",
  "Mid",
  "Senior",
  "Staff",
  "Principal",
  "Lead",
  "Manager",
  "Director",
] as const;
export const CURRENCIES = ["USD", "EUR", "GBP", "INR", "CAD", "AUD", "SGD", "AED"] as const;

type DocOption = { id: string; name: string; file_name?: string | null };

function displayDocName(option: DocOption) {
  return option.file_name || option.name;
}

function selectedDocLabel(options: DocOption[], selectedValue: string, fallback: string) {
  const selected = options.find((option) => option.id === selectedValue);
  return selected ? displayDocName(selected) : fallback;
}

function mergeDocOptions(base: DocOption[], local: DocOption[]) {
  const seen = new Set<string>();
  return [...local, ...base].filter((option) => {
    if (seen.has(option.id)) return false;
    seen.add(option.id);
    return true;
  });
}

function ensureCurrentOption(
  options: DocOption[],
  currentId: string,
  currentName: string,
): DocOption[] {
  if (currentId && !options.some((option) => option.id === currentId)) {
    return [{ id: currentId, name: currentName || "Selected file" }, ...options];
  }
  if (
    !currentId &&
    currentName &&
    !options.some((option) => option.name === currentName || option.file_name === currentName)
  ) {
    return [{ id: `current:${currentName}`, name: currentName }, ...options];
  }
  return options;
}

function isSyntheticOption(id: string) {
  return id.startsWith("current:");
}

export function JobForm({
  initial,
  onSubmit,
  submitLabel = "Save",
  resumes = [],
  coverLetters = [],
}: {
  initial: JobFormData;
  onSubmit: (data: JobFormData) => void | Promise<void>;
  submitLabel?: string;
  resumes?: DocOption[];
  coverLetters?: DocOption[];
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [f, setF] = useState<JobFormData>(initial);
  const [confirmedIncomplete, setConfirmedIncomplete] = useState(false);
  const [nudgeOpen, setNudgeOpen] = useState(false);
  const completeness = useMemo(() => getCompleteness(f), [f]);

  const [fixedSalary, setFixedSalary] = useState<boolean>(
    !initial.expected_ctc_max && !initial.offered_ctc_max,
  );
  const [uploading, setUploading] = useState<"resume" | "cover_letter" | "jd" | null>(null);
  const [localDocs, setLocalDocs] = useState<{ resume: DocOption[]; cover_letter: DocOption[] }>({
    resume: [],
    cover_letter: [],
  });
  const set = <K extends keyof JobFormData>(k: K, v: JobFormData[K]) =>
    setF((p) => ({ ...p, [k]: v }));

  const resumeOptions = ensureCurrentOption(
    mergeDocOptions(resumes, localDocs.resume),
    f.resume_id,
    f.resume_version,
  );
  const coverLetterOptions = ensureCurrentOption(
    mergeDocOptions(coverLetters, localDocs.cover_letter),
    f.cover_letter_id,
    f.cover_letter_version,
  );
  const selectedResumeValue =
    f.resume_id ||
    resumeOptions.find(
      (option) => option.name === f.resume_version || option.file_name === f.resume_version,
    )?.id ||
    "_none";
  const selectedCoverLetterValue =
    f.cover_letter_id ||
    coverLetterOptions.find(
      (option) =>
        option.name === f.cover_letter_version || option.file_name === f.cover_letter_version,
    )?.id ||
    "_none";

  const { data: pastJobs = [] } = useQuery({
    queryKey: ["jobs-for-resume-suggest", user?.id],
    enabled: !!user?.id,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("jobs")
        .select("resume_id,status,jd_text,role,company")
        .not("resume_id", "is", null)
        .limit(500);
      if (error) throw error;
      return data || [];
    },
  });

  const suggestions = useMemo(
    () =>
      suggestResumes(
        [f.jd_text, f.role, f.company].filter(Boolean).join(" "),
        resumeOptions.filter((o) => !isSyntheticOption(o.id)),
        pastJobs,
      ),
    [f.jd_text, f.role, f.company, resumeOptions, pastJobs],
  );
  const topSuggestion = suggestions[0];
  const topSuggestionOption = topSuggestion
    ? resumeOptions.find((o) => o.id === topSuggestion.resumeId)
    : undefined;
  const suggestionAlreadyPicked = topSuggestion && topSuggestion.resumeId === f.resume_id;
  const sourceOptions = useSourceOptions();
  const sourceSelectValue = !f.source
    ? "_none"
    : sourceOptions.isKnown(f.source)
      ? f.source
      : "Other";

  const setJobType = (value: string) =>
    setF((p) => ({
      ...p,
      job_type: value,
      ...(value === "Internship" ? { ctc_period: "Monthly", ctc_currency: "INR" } : {}),
    }));

  const setLevel = (value: string) =>
    setF((p) => ({
      ...p,
      level: value,
      ...(value === "Intern" ? { ctc_period: "Monthly", ctc_currency: "INR" } : {}),
    }));

  const handleUpload = async (kind: "resume" | "cover_letter", file: File) => {
    if (!user) return;
    setUploading(kind);
    try {
      const ext = file.name.split(".").pop() || "bin";
      const path = `${user.id}/${kind}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await supabase.storage.from("resumes").upload(path, file);
      if (upErr) throw upErr;
      const name = file.name.replace(/\.[^.]+$/, "");
      const { data: doc, error: insErr } = await supabase
        .from("resumes")
        .insert({
          user_id: user.id,
          name,
          kind,
          source_type: "file",
          file_path: path,
          file_name: file.name,
        })
        .select("id,name,file_name")
        .single();
      if (insErr) throw insErr;
      if (!doc)
        throw new Error("Upload saved, but the file record was not returned. Please try again.");
      const option = { id: doc.id, name: doc.name, file_name: doc.file_name };
      setF((p) =>
        kind === "resume"
          ? { ...p, resume_id: doc.id, resume_version: displayDocName(option) }
          : { ...p, cover_letter_id: doc.id, cover_letter_version: displayDocName(option) },
      );
      setLocalDocs((p) => ({
        ...p,
        [kind]: [option, ...p[kind].filter((existing) => existing.id !== option.id)],
      }));
      // Refresh resumes list everywhere so it appears in Selects + Dashboard immediately
      await qc.invalidateQueries({ queryKey: ["resumes", user.id] });
      toast.success(`${kind === "resume" ? "Resume" : "Cover letter"} uploaded`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(null);
    }
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (completeness.missing.length > 0 && !confirmedIncomplete) {
          setNudgeOpen(true);
          return;
        }
        onSubmit(f);
      }}
    >
      <AlertDialog open={nudgeOpen} onOpenChange={setNudgeOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {completeness.missing.length} optional detail
              {completeness.missing.length === 1 ? "" : "s"} still empty
            </AlertDialogTitle>
            <AlertDialogDescription>
              These aren’t required — but filling them keeps your tracker clean and
              powers better resume suggestions.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-wrap gap-1.5">
            {completeness.missing.map((m) => (
              <span
                key={m.key}
                className="inline-flex items-center rounded-md border border-dashed border-border px-1.5 py-0.5 text-[11px] text-muted-foreground"
              >
                {m.label}
              </span>
            ))}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setNudgeOpen(false)}>
              Fill them in
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmedIncomplete(true);
                setNudgeOpen(false);
                onSubmit(f);
              }}
            >
              Ignore &amp; save
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="rounded-lg border border-border/70 bg-muted/30 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium">
            Entry completeness — {completeness.percent}%
          </span>
          <span className="text-xs text-muted-foreground">
            {completeness.missing.length === 0
              ? "All details filled 🎉"
              : `${completeness.missing.length} optional field${completeness.missing.length === 1 ? "" : "s"} empty (not required)`}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${completeness.percent}%` }}
          />
        </div>
        {completeness.missing.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {completeness.missing.map((m) => (
              <span
                key={m.key}
                className="inline-flex items-center rounded-md border border-dashed border-border px-1.5 py-0.5 text-[11px] text-muted-foreground"
              >
                {m.label}
              </span>
            ))}
          </div>
        )}
      </div>


      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Job role / title" required>
          <Input
            value={f.role}
            onChange={(e) => set("role", e.target.value)}
            required
            maxLength={200}
          />
        </Field>
        <Field label="Company" required>
          <Input
            value={f.company}
            onChange={(e) => set("company", e.target.value)}
            required
            maxLength={200}
          />
        </Field>
        <Field label="Location">
          <Input
            value={f.location}
            onChange={(e) => set("location", e.target.value)}
            maxLength={200}
          />
        </Field>
        <Field label="Job type">
          <Select
            value={f.job_type || "_none"}
            onValueChange={(v) => setJobType(v === "_none" ? "" : v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_none">—</SelectItem>
              {JOB_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Work mode">
          <Select
            value={f.work_mode || "_none"}
            onValueChange={(v) => set("work_mode", v === "_none" ? "" : v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Remote / Hybrid / Onsite" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_none">—</SelectItem>
              {WORK_MODES.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Job URL">
          <Input
            type="url"
            value={f.url}
            onChange={(e) => set("url", e.target.value)}
            maxLength={2000}
            placeholder="https://..."
          />
        </Field>
        <Field label="Status">
          <Select value={f.status} onValueChange={(v) => set("status", v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Applied date">
          <Input
            type="date"
            value={f.applied_date}
            onChange={(e) => set("applied_date", e.target.value)}
            required
          />
        </Field>
        <Field label="Source">
          <div className="space-y-1.5">
            <Select
              value={sourceSelectValue}
              onValueChange={(v) => set("source", v === "_none" ? "" : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_none">—</SelectItem>
                {sourceOptions.frequent.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Most used</SelectLabel>
                    {sourceOptions.frequent.map((s) => (
                      <SelectItem key={`freq-${s.value}`} value={s.value}>
                        {s.value}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}
                <SelectGroup>
                  {sourceOptions.frequent.length > 0 && <SelectLabel>All sources</SelectLabel>}
                  {sourceOptions.rest.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                  <SelectItem value="Other">Other (type your own)</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            {sourceSelectValue === "Other" && (
              <Input
                value={sourceOptions.isKnown(f.source) ? "" : f.source}
                onChange={(e) => set("source", e.target.value)}
                placeholder="Instagram, WhatsApp group, Telegram group…"
                maxLength={120}
              />
            )}
          </div>
        </Field>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Resume version used">
          <div className="space-y-1.5">
            {topSuggestion && topSuggestionOption && !suggestionAlreadyPicked && (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-xs">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span className="text-foreground">
                  Suggested: <b>{displayDocName(topSuggestionOption)}</b> · {topSuggestion.match}% JD match
                  {topSuggestion.responseRate > 0 && (
                    <> · {Math.round(topSuggestion.responseRate * 100)}% past response</>
                  )}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-6 px-2 text-xs ml-auto"
                  onClick={() => {
                    set("resume_id", topSuggestion.resumeId);
                    set("resume_version", displayDocName(topSuggestionOption));
                  }}
                >
                  Use
                </Button>
              </div>
            )}
            <Select
              value={selectedResumeValue}
              onValueChange={(v) => {
                const selected = resumeOptions.find((option) => option.id === v);
                set("resume_id", v === "_none" || isSyntheticOption(v) ? "" : v);
                set("resume_version", selected ? displayDocName(selected) : "");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select saved resume" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_none">No resume selected</SelectItem>
                {resumeOptions.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {displayDocName(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
              <span>Pick a saved resume above, or</span>
              <UploadRow
                kind="resume"
                uploading={uploading}
                attached={selectedDocLabel(resumeOptions, selectedResumeValue, f.resume_version)}
                onFile={(file) => handleUpload("resume", file)}
              />
            </div>
          </div>
        </Field>

        <Field label="Cover letter used">
          <div className="space-y-1.5">
            {coverLetterOptions.length > 0 ? (
              <Select
                value={selectedCoverLetterValue}
                onValueChange={(v) => {
                  const selected = coverLetterOptions.find((option) => option.id === v);
                  set("cover_letter_id", v === "_none" || isSyntheticOption(v) ? "" : v);
                  set("cover_letter_version", selected ? displayDocName(selected) : "");
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">—</SelectItem>
                  {coverLetterOptions.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {displayDocName(r)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                value={f.cover_letter_version}
                onChange={(e) => {
                  set("cover_letter_id", "");
                  set("cover_letter_version", e.target.value);
                }}
                placeholder="e.g. SaaS cover v1"
                maxLength={100}
              />
            )}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
              <span>Pick above, or</span>
              <UploadRow
                kind="cover_letter"
                uploading={uploading}
                attached={
                  coverLetterOptions.find((option) => option.id === selectedCoverLetterValue)
                    ?.file_name ?? undefined
                }
                onFile={(file) => handleUpload("cover_letter", file)}
              />
            </div>
          </div>
        </Field>
      </div>


      <div className="space-y-3">
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-border"
            checked={fixedSalary}
            onChange={(e) => {
              const checked = e.target.checked;
              setFixedSalary(checked);
              if (checked) {
                setF((p) => ({ ...p, expected_ctc: "", expected_ctc_max: "", offered_ctc_max: "" }));
              }
            }}
          />
          Fixed salary (e.g. ₹45k/month or 20 LPA — no range)
        </label>
        <div
          className={
            fixedSalary
              ? "grid gap-4 md:grid-cols-2 lg:grid-cols-4"
              : "grid gap-4 md:grid-cols-3 lg:grid-cols-7"
          }
        >
          <Field label="Level">
            <Select
              value={f.level || "_none"}
              onValueChange={(v) => setLevel(v === "_none" ? "" : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_none">—</SelectItem>
                {LEVELS.map((l) => (
                  <SelectItem key={l} value={l}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Pay period">
            <Select value={f.ctc_period || "Annual"} onValueChange={(v) => set("ctc_period", v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CTC_PERIODS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Currency">
            <Select value={f.ctc_currency || "INR"} onValueChange={(v) => set("ctc_currency", v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {fixedSalary ? (
            <Field label={f.ctc_period === "Annual" ? "Offered" : "Offered monthly"}>
              <Input
                type="number"
                min="0"
                step={f.ctc_period === "Annual" ? "1000" : "100"}
                value={f.offered_ctc}
                onChange={(e) => set("offered_ctc", e.target.value)}
                placeholder={f.ctc_period === "Annual" ? "e.g. 2000000" : "e.g. 45000"}
              />
            </Field>
          ) : (
            <>

              <Field label={f.ctc_period === "Annual" ? "Expected from" : "Expected monthly from"}>
                <Input
                  type="number"
                  min="0"
                  step={f.ctc_period === "Annual" ? "1000" : "100"}
                  value={f.expected_ctc}
                  onChange={(e) => set("expected_ctc", e.target.value)}
                  placeholder={f.ctc_period === "Annual" ? "e.g. 1200000" : "e.g. 50000"}
                />
              </Field>
              <Field label={f.ctc_period === "Annual" ? "Expected to" : "Expected monthly to"}>
                <Input
                  type="number"
                  min="0"
                  step={f.ctc_period === "Annual" ? "1000" : "100"}
                  value={f.expected_ctc_max}
                  onChange={(e) => set("expected_ctc_max", e.target.value)}
                  placeholder={f.ctc_period === "Annual" ? "e.g. 1500000" : "e.g. 100000"}
                />
              </Field>
              <Field label={f.ctc_period === "Annual" ? "Offered from" : "Offered monthly from"}>
                <Input
                  type="number"
                  min="0"
                  step={f.ctc_period === "Annual" ? "1000" : "100"}
                  value={f.offered_ctc}
                  onChange={(e) => set("offered_ctc", e.target.value)}
                  placeholder={f.ctc_period === "Annual" ? "e.g. 1200000" : "e.g. 50000"}
                />
              </Field>
              <Field label={f.ctc_period === "Annual" ? "Offered to" : "Offered monthly to"}>
                <Input
                  type="number"
                  min="0"
                  step={f.ctc_period === "Annual" ? "1000" : "100"}
                  value={f.offered_ctc_max}
                  onChange={(e) => set("offered_ctc_max", e.target.value)}
                  placeholder={f.ctc_period === "Annual" ? "e.g. 1500000" : "e.g. 100000"}
                />
              </Field>
            </>
          )}
        </div>
      </div>


      <Field label="Job description (optional)">
        <div className="space-y-2">
          <Textarea
            rows={5}
            value={f.jd_text}
            onChange={(e) => set("jd_text", e.target.value)}
            maxLength={20000}
            placeholder="Paste the job description here…"
          />
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
            <span>Or attach a file —</span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-accent">
              {uploading === "jd" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              {uploading === "jd" ? "Uploading…" : "Attach JD file"}
              <input
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,.txt,.rtf,.odt,.md"
                disabled={uploading === "jd"}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file || !user) return;
                  setUploading("jd");
                  try {
                    const ext = file.name.split(".").pop() || "bin";
                    const path = `${user.id}/jd/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
                    const { error: upErr } = await supabase.storage.from("resumes").upload(path, file);
                    if (upErr) throw upErr;
                    setF((p) => ({ ...p, jd_file_path: path, jd_file_name: file.name }));
                    toast.success("JD attached");
                  } catch (err: unknown) {
                    toast.error(err instanceof Error ? err.message : "Upload failed");
                  } finally {
                    setUploading(null);
                  }
                }}
              />
            </label>
            {f.jd_file_name && (
              <span className="inline-flex items-center gap-1 truncate">
                <Paperclip className="h-3 w-3" /> {f.jd_file_name}
                <button
                  type="button"
                  className="ml-1 underline hover:text-foreground"
                  onClick={() => setF((p) => ({ ...p, jd_file_path: "", jd_file_name: "" }))}
                >
                  remove
                </button>
              </span>
            )}
          </div>
        </div>
      </Field>

      <Field label="Notes">
        <Textarea
          rows={4}
          value={f.notes}
          onChange={(e) => set("notes", e.target.value)}
          maxLength={5000}
        />
      </Field>


      <div className="flex justify-end">
        <Button type="submit" disabled={!!uploading}>
          {uploading ? "Uploading…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label} {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
    </div>
  );
}

function UploadRow({
  kind,
  uploading,
  attached,
  onFile,
}: {
  kind: "resume" | "cover_letter";
  uploading: "resume" | "cover_letter" | "jd" | null;

  attached?: string;
  onFile: (file: File) => void;
}) {
  const busy = uploading === kind;
  return (
    <div className="flex items-center gap-2">
      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-accent">
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Upload className="h-3.5 w-3.5" />
        )}
        {busy ? "Uploading…" : "Attach file"}
        <input
          type="file"
          className="hidden"
          accept=".pdf,.doc,.docx,.txt,.rtf,.odt"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFile(file);
            e.target.value = "";
          }}
        />
      </label>
      {attached && (
        <span className="inline-flex items-center gap-1 truncate text-xs text-muted-foreground">
          <Paperclip className="h-3 w-3" /> {attached}
        </span>
      )}
    </div>
  );
}
