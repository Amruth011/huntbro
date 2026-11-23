import { useMemo, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { atsMatch } from "@/lib/ats-match";

export function AtsMatcher({ resumes = [] }: { resumes?: { id: string; name: string; content_text: string | null }[] }) {
  const withText = resumes.filter((d) => d.content_text?.trim());
  const [jd, setJd] = useState("");
  const [resume, setResume] = useState("");
  const r = useMemo(() => atsMatch(jd, resume), [jd, resume]);
  const ready = jd.trim() && resume.trim();
  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 className="text-lg font-semibold">Resume keyword match</h2>
        <p className="text-sm text-muted-foreground">Paste a job description and your resume text to see which keywords you're missing before applying. Nothing leaves your device.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="ats-jd">Job description</Label>
          <Textarea id="ats-jd" rows={7} value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Paste the job posting…" /></div>
        <div className="space-y-1.5"><div className="flex items-center justify-between gap-2"><Label htmlFor="ats-cv">Your resume text</Label>
            {withText.length > 0 && (
              <select aria-label="Use a saved resume" className="rounded-md border border-input bg-background px-2 py-1 text-xs" value="" onChange={(e) => { const d = withText.find((x) => x.id === e.target.value); if (d) setResume(d.content_text ?? ""); }}>
                <option value="">Use saved resume…</option>
                {withText.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            )}</div>
          <Textarea id="ats-cv" rows={7} value={resume} onChange={(e) => setResume(e.target.value)} placeholder="Paste your resume…" /></div>
      </div>
      {ready && (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="text-3xl font-bold">{r.score}%</span>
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
