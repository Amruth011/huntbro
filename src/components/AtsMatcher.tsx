import { useMemo, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { atsMatch } from "@/lib/ats-match";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { linkedResumeText, type WorkflowResume } from "@/lib/job-workflow";
import { Button } from "@/components/ui/button";
import { FlaskConical } from "lucide-react";

export function AtsMatcher({ resumes = [], initialJobDescription = "", initialResumeId = null, embedded = false, sample }: { resumes?: WorkflowResume[]; initialJobDescription?: string; initialResumeId?: string | null; embedded?: boolean; sample?: { jobDescription: string; resume: string } }) {
  const withText = resumes.filter((d) => d.content_text?.trim());
  const [jd, setJd] = useState(initialJobDescription);
  const [resume, setResume] = useState(() => linkedResumeText({ resume_id: initialResumeId }, resumes));
  const [selectedResume, setSelectedResume] = useState(() => withText.some((d) => d.id === initialResumeId) ? initialResumeId ?? "manual" : "manual");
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
          <Textarea id="ats-jd" rows={7} value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Paste the job posting…" /></div>
        <div className="space-y-1.5"><div className="flex items-center justify-between gap-2"><Label htmlFor="ats-cv">Your resume text</Label>
            {withText.length > 0 && (
              <Select value={selectedResume} onValueChange={(id) => { setSelectedResume(id); const d = withText.find((x) => x.id === id); if (d) setResume(d.content_text ?? ""); }}>
                <SelectTrigger aria-label="Use a saved resume" className="h-9 w-44 min-w-0 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="manual">Pasted / edited text</SelectItem>{withText.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
              </Select>
            )}</div>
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
