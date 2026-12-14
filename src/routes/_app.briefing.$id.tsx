import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { format } from "date-fns";
import { ArrowLeft, CalendarClock, ExternalLink, FileText, NotebookPen, Pencil, Printer } from "lucide-react";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { DebriefDialog } from "@/components/DebriefDialog";
import { InterviewCalendarMenu } from "@/components/InterviewCalendarMenu";
import { ContactList, useCompanyContacts } from "@/components/CompanyContacts";
import { buildBriefing, QUESTIONS_TO_ASK, type BriefingNotes, type BriefingRow } from "@/lib/interview-briefing";
import type { Job, JobEvent } from "@/lib/jobs-shared";

export const Route = createFileRoute("/_app/briefing/$id")({
  errorComponent: ({ error }) => <RouteError error={error} title="Interview briefing failed to load" />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({
    meta: [
      { title: "Interview briefing — Huntbro" },
      { name: "description", content: "One page with everything you saved about an application: interview notes, questions to practise, STAR stories and questions to ask." },
      { property: "og:title", content: "Interview briefing — Huntbro" },
      { property: "og:description", content: "Walk into your interview with your notes, stories and questions on one page." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: InterviewBriefing,
});

const db = supabase as unknown as { from: (t: string) => any };
const when = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? iso : format(d, "EEE d MMM, p"); };

function InterviewBriefing() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const [debriefOpen, setDebriefOpen] = useState(false);

  const job = useQuery({
    queryKey: ["job", user?.id, id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select("*").eq("id", id).single();
      if (error) throw error;
      return data as Job;
    },
  });
  const events = useQuery({
    queryKey: ["job_events", id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("job_events").select("*").eq("job_id", id).order("occurred_at", { ascending: false });
      if (error) throw error;
      return data as JobEvent[];
    },
  });
  const rows = useQuery({
    queryKey: ["interview-prep", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await db.from("wins_vents").select("*").in("kind", ["interview", "star"]).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as BriefingRow[];
    },
  });

  const resumeId = job.data?.resume_id ?? null;
  // Optional extra: the briefing still loads if the resume name can't be read.
  const resume = useQuery({
    queryKey: ["briefing-resume", user?.id, resumeId],
    enabled: !!user && !!resumeId,
    queryFn: async () => {
      const { data, error } = await supabase.from("resumes").select("id,name,file_name").eq("id", resumeId as string).maybeSingle();
      if (error) throw error;
      return data as { id: string; name: string; file_name: string | null } | null;
    },
  });

  const people = useCompanyContacts(job.data ? { id: job.data.id, company: job.data.company } : null);
  const b = useMemo(() => job.data ? buildBriefing(job.data, events.data ?? [], rows.data ?? []) : null, [job.data, events.data, rows.data]);

  if (!user || job.isPending || events.isPending || rows.isPending) {
    return <p role="status" className="p-6 text-sm text-muted-foreground">Gathering your notes for this interview…</p>;
  }
  if (job.isError || events.isError || rows.isError || !job.data || !b) {
    return (
      <div role="alert" className="mx-auto max-w-3xl space-y-3 p-6">
        <p>Couldn't load this application's briefing.</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { void job.refetch(); void events.refetch(); void rows.refetch(); }}>Try again</Button>
          <Button variant="ghost" asChild><Link to="/dashboard">Back to dashboard</Link></Button>
        </div>
      </div>
    );
  }
  const j = job.data;
  const facts = [j.status, j.level, j.work_mode, j.location, j.job_type].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-8">
      <div className="interview-no-print flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" asChild><Link to="/jobs/$id" params={{ id }}><ArrowLeft className="mr-1 h-4 w-4" />Back to application</Link></Button>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setDebriefOpen(true)}><NotebookPen className="mr-1 h-4 w-4" />Debrief this round</Button>
          <Button variant="outline" size="sm" asChild><Link to="/interview-prep" search={{ job: id }}><Pencil className="mr-1 h-4 w-4" />Edit interview notes</Link></Button>
          <Button size="sm" onClick={() => window.print()}><Printer className="mr-1 h-4 w-4" />Print / Save as PDF</Button>
        </div>
      </div>

      <DebriefDialog job={j} open={debriefOpen} onOpenChange={setDebriefOpen} />

      <article className="interview-cheat-sheet space-y-5 rounded-2xl border bg-card p-5 text-sm sm:p-6">
        <header className="space-y-1 border-b pb-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Interview briefing</p>
          <h1 className="break-words text-2xl font-semibold">{j.company} · {j.role}</h1>
          {facts && <p className="text-muted-foreground">{facts}</p>}
          {b.nextInterview ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <p className="flex min-w-0 items-center gap-1.5 font-medium"><CalendarClock className="h-4 w-4 shrink-0" /><span className="min-w-0 break-words">Next: {b.nextInterview.title} — {when(b.nextInterview.occurred_at)}</span></p>
              <div className="interview-no-print"><InterviewCalendarMenu event={{ id: b.nextInterview.id, title: `${j.company} · ${j.role} · ${b.nextInterview.title}`, start: b.nextInterview.occurred_at, description: b.nextInterview.body ?? "" }} /></div>
            </div>
          ) : b.notes?.date ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <p className="flex items-center gap-1.5 font-medium"><CalendarClock className="h-4 w-4 shrink-0" />Interview date: {b.notes.date}</p>
              <div className="interview-no-print"><InterviewCalendarMenu event={{ id: b.notes.id, title: `${j.company} · ${j.role}`, start: b.notes.date, allDay: true, description: b.notes.rounds }} /></div>
            </div>
          ) : null}
          {(resume.data || j.resume_version) && (
            <p className="flex items-start gap-1.5"><FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /><span className="min-w-0 break-words">Resume you sent: <span className="font-medium">{[resume.data?.name, j.resume_version].filter(Boolean).join(" · ")}</span>{resume.data && <> — <Link to="/resumes" className="interview-no-print text-primary underline">open in Resumes</Link></>}</span></p>
          )}
          {j.url && <a href={j.url} target="_blank" rel="noreferrer" className="interview-no-print inline-flex items-center gap-1 text-primary hover:underline">Open job posting<ExternalLink className="h-3.5 w-3.5" /></a>}
        </header>

        <Section title="What they're looking for">
          {b.focus.length > 0 ? (
            <>
              <p className="text-muted-foreground">Most repeated terms in the job description you saved. Have one example ready for each.</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">{b.focus.map((k) => <li key={k} className="rounded-md border bg-background px-2 py-0.5">{k}</li>)}</ul>
            </>
          ) : <Empty>No job description saved. <Link to="/jobs/$id" params={{ id }} className="text-primary underline">Paste it on the application</Link> to see its key terms here.</Empty>}
        </Section>

        <Section title="Your notes for this interview">
          {b.notes ? <NotesBlock n={b.notes} /> : <Empty>Nothing saved yet. <Link to="/interview-prep" search={{ job: id }} className="text-primary underline">Add rounds, topics and questions</Link> as you learn them.</Empty>}
        </Section>

        {b.pastAtCompany.length > 0 && (
          <Section title={`Asked before at ${j.company}`}>
            <div className="space-y-3">{b.pastAtCompany.map((n) => <NotesBlock key={n.id} n={n} heading />)}</div>
          </Section>
        )}

        <Section title="Your STAR stories">
          {b.stories.length > 0 ? (
            <ul className="space-y-3">
              {b.stories.map((s) => (
                <li key={s.id} className="interview-cheat-entry break-words">
                  <h3 className="font-semibold">{s.title}</h3>
                  {s.situation && <p><b>S:</b> {s.situation}</p>}
                  {s.task && <p><b>T:</b> {s.task}</p>}
                  <p><b>A:</b> {s.action}</p>
                  {s.result && <p><b>R:</b> {s.result}</p>}
                </li>
              ))}
            </ul>
          ) : <Empty>No STAR stories yet. Behavioural rounds go better with 3–5 ready. <Link to="/interview-prep" className="text-primary underline">Write one</Link>.</Empty>}
        </Section>

        {people.contacts.length > 0 ? (
          <Section title={`People you know at ${j.company}`}>
            <ContactList contacts={people.contacts} actions={false} />
            <p className="text-xs text-muted-foreground">From your saved outreach contacts — status is what you recorded.</p>
          </Section>
        ) : people.isError ? (
          <div role="alert" className="interview-no-print flex flex-wrap items-center gap-2 text-sm">
            <p className="min-w-0 flex-1">Couldn't load your saved contacts for this company.</p>
            <Button size="sm" variant="outline" onClick={() => { void people.refetch(); }}>Try again</Button>
          </div>
        ) : null}

        <Section title="Questions to ask them">
          <p className="text-muted-foreground">General questions that work in most interviews — pick two or three.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">{QUESTIONS_TO_ASK.map((q) => <li key={q}>{q}</li>)}</ul>
        </Section>

        {j.notes?.trim() && (
          <Section title="Your application notes">
            <p className="whitespace-pre-wrap break-words">{j.notes}</p>
          </Section>
        )}

        <Section title="Recent activity">
          {b.timeline.length > 0 ? (
            <ul className="space-y-2">
              {b.timeline.map((e) => (
                <li key={e.id} className="break-words">
                  <span className="font-medium">{e.title}</span> <span className="text-muted-foreground">· {e.kind} · {when(e.occurred_at)}</span>
                  {e.body && <p className="whitespace-pre-wrap text-muted-foreground">{e.body}</p>}
                </li>
              ))}
            </ul>
          ) : <Empty>No emails, calls or interviews logged on this application yet.</Empty>}
        </Section>
      </article>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-1.5"><h2 className="interview-question-group text-base font-semibold">{title}</h2>{children}</section>;
}
function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-muted-foreground">{children}</p>;
}
function NotesBlock({ n, heading = false }: { n: BriefingNotes; heading?: boolean }) {
  return (
    <div className="interview-cheat-entry space-y-1 break-words">
      {heading && <h3 className="font-semibold">{n.role || "Earlier interview"}{n.date && ` · ${n.date}`}{n.outcome && ` · ${n.outcome}`}</h3>}
      {n.rounds && <p><b>Rounds:</b> {n.rounds}</p>}
      {n.topics && <p><b>Topics:</b> {n.topics}</p>}
      {n.toPractise.length > 0 && (
        <>
          <p className="font-medium">Still to practise ({n.toPractise.length}/{n.questionCount}):</p>
          <ul className="list-disc pl-5">{n.toPractise.map((q, i) => <li key={`${i}-${q}`}>{q}</li>)}</ul>
        </>
      )}
      {n.questionCount > 0 && n.toPractise.length === 0 && <p>✅ All {n.questionCount} saved questions practised</p>}
      {n.tips && <p><b>Remember:</b> {n.tips}</p>}
      {!n.rounds && !n.topics && n.questionCount === 0 && !n.tips && <p className="text-muted-foreground">Notes started but empty so far.</p>}
    </div>
  );
}
