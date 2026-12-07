import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ClipboardList, FileSearch, GraduationCap, Handshake, Mail, MessageSquarePlus, MoreHorizontal, NotebookPen, Send } from "lucide-react";
import { DebriefDialog } from "@/components/DebriefDialog";
import { JobFollowUpDialog } from "@/components/FollowUpDialog";
import { QuickLogDialog } from "@/components/QuickLogDialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Job } from "@/lib/jobs-shared";
import { canNegotiateOffer } from "@/lib/job-workflow";

export function JobWorkflowMenu({ job }: { job: Pick<Job, "id" | "company" | "role" | "status"> }) {
  const [logOpen, setLogOpen] = useState(false);
  const [followOpen, setFollowOpen] = useState(false);
  const [debriefOpen, setDebriefOpen] = useState(false);
  return (
    <div onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-10 w-10 shrink-0" title="Job tools" aria-label={`Job tools for ${job.company} · ${job.role}`}><MoreHorizontal className="h-4 w-4" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-w-[calc(100vw-2rem)]">
          <DropdownMenuLabel className="max-w-64 truncate">{job.company} · {job.role}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setLogOpen(true)}><MessageSquarePlus className="mr-2 h-4 w-4" />Log activity</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setFollowOpen(true)}><Mail className="mr-2 h-4 w-4" />Write follow-up</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link to="/jobs/$id" params={{ id: job.id }} search={{ tool: "ats" }}><FileSearch className="mr-2 h-4 w-4" />Match resume</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/interview-prep" search={{ job: job.id }}><GraduationCap className="mr-2 h-4 w-4" />Prepare for interview</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/briefing/$id" params={{ id: job.id }}><ClipboardList className="mr-2 h-4 w-4" />Interview briefing</Link></DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDebriefOpen(true)}><NotebookPen className="mr-2 h-4 w-4" />Debrief interview</DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/outreach" search={{ job: job.id }}><Send className="mr-2 h-4 w-4" />Message a new contact</Link></DropdownMenuItem>
          {canNegotiateOffer(job) && <DropdownMenuItem asChild><Link to="/jobs/$id" params={{ id: job.id }} search={{ tool: "offer" }}><Handshake className="mr-2 h-4 w-4" />Review &amp; negotiate offer</Link></DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      <QuickLogDialog job={job} open={logOpen} onOpenChange={setLogOpen} />
      <JobFollowUpDialog job={job} open={followOpen} onOpenChange={setFollowOpen} />
      <DebriefDialog job={job} open={debriefOpen} onOpenChange={setDebriefOpen} />
    </div>
  );
}