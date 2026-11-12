import { useState } from "react";
import { CalendarPlus, Download, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { interviewIcs, googleInterviewUrl, type InterviewCalendarEvent } from "@/lib/interview-calendar";
import { toast } from "sonner";

export function InterviewCalendarMenu({ event }: { event: InterviewCalendarEvent }) {
  const [duration, setDuration] = useState(60);
  const selected = { ...event, durationMinutes: duration };
  const download = () => {
    try {
      const url = URL.createObjectURL(new Blob([interviewIcs(selected)], { type: "text/calendar;charset=utf-8" }));
      const a = document.createElement("a"); a.href = url; a.download = "huntbro-interview.ics"; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast.error("Choose a valid interview date"); }
  };
  return <Popover>
    <PopoverTrigger asChild><Button size="sm" variant="outline" className="h-11" aria-label={`Add ${event.title} to calendar`}><CalendarPlus />Calendar</Button></PopoverTrigger>
    <PopoverContent align="start" className="w-64 space-y-3">
      <p className="text-sm font-medium break-words">{event.title}</p>
      {event.allDay ? <p className="text-xs text-muted-foreground">All-day · {event.start}</p> : <label className="block space-y-1 text-sm">Duration<select className="h-10 w-full rounded-md border bg-background px-2" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>{[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select></label>}
      <Button variant="outline" className="h-11 w-full" onClick={download}><Download />Download .ics</Button>
      <Button variant="outline" className="h-11 w-full" onClick={() => { try { window.open(googleInterviewUrl(selected), "_blank", "noopener,noreferrer"); } catch { toast.error("Choose a valid interview date"); } }}><ExternalLink />Google Calendar</Button>
    </PopoverContent>
  </Popover>;
}