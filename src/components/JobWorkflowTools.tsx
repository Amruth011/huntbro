import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { ClipboardList, FileSearch, GraduationCap, Mail, NotebookPen, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AtsMatcher } from "@/components/AtsMatcher";
import { DebriefDialog } from "@/components/DebriefDialog";
import { JobFollowUpDialog } from "@/components/FollowUpDialog";
import { JobOutreach } from "@/components/JobOutreach";
import { OfferComparator } from "@/components/OfferComparator";
import { canNegotiateOffer, type WorkflowResume } from "@/lib/job-workflow";
import type { Job } from "@/lib/jobs-shared";

export function JobWorkflowTools({ job, resumes, jobs, resumesPending, resumesError, retryResumes, tool, onToolChange }: {
  job: Job; resumes: WorkflowResume[]; jobs: Job[]; resumesPending: boolean; resumesError: boolean; retryResumes: () => void;
  tool: "ats" | "offer" | undefined; onToolChange: (tool: "ats" | "offer" | undefined) => void;
}) {
  const linked = resumes.find((resume) => resume.id === job.resume_id);
  const matchTrigger = useRef<HTMLButtonElement>(null);
  const [followOpen, setFollowOpen] = useState(false);
  const [debriefOpen, setDebriefOpen] = useState(false);
  const [reachOpen, setReachOpen] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <Button ref={matchTrigger} variant="outline" onClick={() => onToolChange("ats")}><FileSearch className="mr-2 h-4 w-4" />Match resume</Button>
      <Button variant="outline" asChild><Link to="/interview-prep" search={{ job: job.id }}><GraduationCap className="mr-2 h-4 w-4" />Prepare for interview</Link></Button>
      <Button variant="outline" asChild><Link to="/briefing/$id" params={{ id: job.id }}><ClipboardList className="mr-2 h-4 w-4" />Interview briefing</Link></Button>
      <Button variant="outline" onClick={() => setDebriefOpen(true)}><NotebookPen className="mr-2 h-4 w-4" />Debrief interview</Button>
      <Button variant="outline" onClick={() => setFollowOpen(true)}><Mail className="mr-2 h-4 w-4" />Write follow-up</Button>
      <Button variant="outline" onClick={() => setReachOpen(true)}><Send className="mr-2 h-4 w-4" />Message a new contact</Button>
      {reachOpen && <JobOutreach job={job} onClose={() => setReachOpen(false)} />}
      <JobFollowUpDialog job={job} open={followOpen} onOpenChange={setFollowOpen} />
      <DebriefDialog job={job} open={debriefOpen} onOpenChange={setDebriefOpen} />
      {canNegotiateOffer(job) && <OfferComparator key={job.id} jobs={[job, ...jobs.filter((item) => item.id !== job.id)]} initialJobId={job.id} controlledOpen={tool === "offer"} onOpenChange={(open) => onToolChange(open ? "offer" : undefined)} />}
      <Dialog open={tool === "ats"} onOpenChange={(open) => { if (!open) onToolChange(undefined); }}>
        <DialogContent onCloseAutoFocus={(event) => { event.preventDefault(); matchTrigger.current?.focus(); }} className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="pr-6"><DialogTitle className="break-words">{job.company} · {job.role}</DialogTitle><DialogDescription>Resume keyword match</DialogDescription></DialogHeader>
          {resumesPending ? <p role="status" className="py-8 text-center text-sm text-muted-foreground">Loading your saved resumes…</p> : resumesError ? <div role="alert" className="space-y-3"><p>Couldn't load your resumes.</p><Button variant="outline" onClick={retryResumes}>Try again</Button></div> : <>
            {!job.jd_text?.trim() && <p role="status" className="text-sm text-muted-foreground">No job description saved for this application. Paste it below to compare.</p>}
            {!linked?.content_text?.trim() && <p role="status" className="text-sm text-muted-foreground">{job.resume_id ? "The linked resume has no saved text. Choose a text resume or paste its contents below." : "No resume linked to this application. Choose a saved text resume or paste one below."}</p>}
            <AtsMatcher key={job.id} resumes={resumes} initialJobDescription={job.jd_text ?? ""} initialResumeId={job.resume_id} embedded />
          </>}
        </DialogContent>
      </Dialog>
    </div>
  );
}