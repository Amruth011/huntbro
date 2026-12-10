import { useMemo, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { atsMatch } from "@/lib/ats-match";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { applicationsWithDescription, linkedResumeText, type ResumeApplication, type WorkflowResume } from "@/lib/job-workflow";
import { Button } from "@/components/ui/button";
import { FlaskConical, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/local-db";
import { canReadText, extractResumeText } from "@/lib/pdf-text";

export function AtsMatcher({ resumes = [], applications, initialJobDescription = "", initialResumeId = null, embedded = false, sample }: { resumes?: WorkflowResume[]; applications?: ResumeApplication[]; initialJobDescription?: string; initialResumeId?: string | null; embedded?: boolean; sample?: { jobDescription: string; resume: string } }) {
  const qc = useQueryClient();
  const readable = (d: WorkflowResume) => !!d.file_path && !!canReadText(d.file_name ?? d.file_path);
  const withText = resumes.filter((d) => d.content_text?.trim() || readable(d));
  const [jd, setJd] = useState(initialJobDescription);
  const [resume, setResume] = useState(() => linkedResumeText({ resume_id: initialResumeId }, resumes));
  const [selectedResume, setSelectedResume] = useState(() => withText.some((d) => d.id === initialResumeId) ? initialResumeId ?? "manual" : "manual");
  const [reading, setReading] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState("manual");
  const descriptions = applicationsWithDescription(applications ?? []);

  // Picking an uploaded PDF reads its text on this device once, then saves it so it is instant next time.
  async function pickResume(id: string) {
    setSelectedResume(id);
    const d = withText.find((x) => x.id === id);
    if (!d) return;
    if (d.content_text?.trim()) { setResume(d.content_text); return; }
    if (!d.file_path) return;
    setReading(true);
    try {
      const { data: blob, error } = await supabase.storage.from("resumes").download(d.file_path);
      if (error || !blob) throw new Error(error?.message || "Couldn't open the file");
      const text = await extractResumeText(blob, d.file_name ?? d.file_path);
      setResume(text);
      const { error: saveErr } = await supabase.from("resumes").update({ content_text: text }).eq("id", d.id);
      if (saveErr) toast.message("Text read from your file, but it couldn't be saved for next time.");
      else for (const key of ["resumes-full", "resumes", "job-workflow-resumes"]) void qc.invalidateQueries({ queryKey: [key] });
    } catch (e) {
      setSelectedResume("manual");
      toast.error(e instanceof Error ? e.message : "Couldn't read this resume. Paste its text instead.");
    } finally {
      setReading(false);
    }
  }
  const r = useMemo(() => atsMatch(jd, resume), [jd, resume]);
  const ready = jd.trim() && resume.trim();
  return (
    <section className={embedded ? "space-y-4" : "space-y-4 rounded-xl border border-border bg-card p-5"}>
      <div>
        <h2 className="text-lg font-semibold">Resume keyword match</h2>
        <p className="text-sm text-muted-foreground">Keyword overlap, not an ATS pass probability. This comparison runs on your device.</p>
        {sample && <Button variant="outline" size="sm" className="mt-3" onClick={() => { setJd(sample.jobDescription); setResume(sample.resume); setSelectedResume("manual"); }}><FlaskConical className="mr-2 h-4 w-4" />Load sample JD &amp; resume</Button>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="ats-jd">Job description</Label>
          {applications && (descriptions.length ? <Select value={selectedApplication} onValueChange={(id) => {
            setSelectedApplication(id);
            const job = descriptions.find((item) => item.id === id);
            if (job) setJd(job.jd_text ?? "");
          }}>
            <SelectTrigger aria-label="Load description from application" className="w-full min-w-0"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="manual">Pasted / edited description</SelectItem>{descriptions.map((job) => <SelectItem key={job.id} value={job.id}>{job.company} · {job.role}</SelectItem>)}</SelectContent>
          </Select> : <p className="text-xs text-muted-foreground">No recorded job descriptions yet — paste one below.</p>)}
          <Textarea id="ats-jd" rows={7} value={jd} onChange={(e) => { setJd(e.target.value); setSelectedApplication("manual"); }} placeholder="Paste the job posting…" /></div>
        <div className="space-y-1.5"><div className="flex items-center justify-between gap-2"><Label htmlFor="ats-cv">Your resume text</Label>
            {withText.length > 0 && (
              <Select value={selectedResume} disabled={reading} onValueChange={(id) => { void pickResume(id); }}>
                <SelectTrigger aria-label="Use a saved resume" className="h-9 w-44 min-w-0 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="manual">Pasted / edited text</SelectItem>{withText.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
              </Select>
            )}</div>
          {reading && <p role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" />Reading text from your resume file…</p>}
          <Textarea id="ats-cv" rows={7} value={resume} onChange={(e) => { setResume(e.target.value); setSelectedResume("manual"); }} placeholder="Paste your resume…" /></div>
      </div>
      {ready && (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="text-3xl font-bold" aria-label={`${r.score}% keyword overlap`}>{r.score}%</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-all" style={{ width: `${r.score}%` }} />
            </div>
          </div>
          <KeywordList title={`Missing (${r.missing.length})`} words={r.missing} tone="border-destructive/40 text-destructive" />
          <KeywordList title={`Matched (${r.matched.length})`} words={r.matched} tone="border-primary/40 text-primary" />
        </div>
      )}
    </section>
  );
}

function KeywordList({ title, words, tone }: { title: string; words: string[]; tone: string }) {
  if (!words.length) return null;
  return (
    <div><p className="mb-1.5 text-sm font-medium">{title}</p>
      <div className="flex flex-wrap gap-1.5">{words.map((w) => <span key={w} className={`rounded-full border px-2.5 py-0.5 text-xs ${tone}`}>{w}</span>)}</div>
    </div>
  );
}
