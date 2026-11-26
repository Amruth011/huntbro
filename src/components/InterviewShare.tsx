import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { interviewShareDraft } from "@/lib/interview-share";

export function InterviewShare({ company, role, rounds, questions }: { company: string; role: string; rounds: string; questions: string[] }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number[]>(questions.map((_, i) => i));
  const [includeCompany, setIncludeCompany] = useState(false);
  const [includeProcess, setIncludeProcess] = useState(false);
  const [edited, setEdited] = useState<string | null>(null);
  const draft = interviewShareDraft({ company, role, rounds, questions: questions.filter((_, i) => selected.includes(i)), includeCompany, includeProcess });
  const content = edited ?? draft.content;
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><Button size="icon" variant="ghost" aria-label="Share to Hunter Feed" disabled={!questions.length}><Share2 className="h-4 w-4" /></Button></DialogTrigger>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto p-4 sm:p-6">
      <DialogHeader className="pr-6"><DialogTitle>Share interview questions</DialogTitle><DialogDescription>Anonymous draft only — nothing is posted until you review and publish in Hunter Feed.</DialogDescription></DialogHeader>
      <div className="max-h-48 space-y-3 overflow-y-auto border-y py-3">{questions.map((question, i) => <label key={i} className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={selected.includes(i)} onChange={(e) => { setSelected((old) => e.target.checked ? [...old, i] : old.filter((index) => index !== i)); setEdited(null); }} /><span className="min-w-0 break-words">{question}</span></label>)}</div>
      <div className="space-y-3 text-sm">
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={includeCompany} onChange={(e) => { setIncludeCompany(e.target.checked); setEdited(null); }} /><span className="break-words">Include company: {company || "Not recorded"}</span></label>
        {!!rounds && <label className="flex items-center gap-3"><input type="checkbox" className="h-4 w-4" checked={includeProcess} onChange={(e) => { setIncludeProcess(e.target.checked); setEdited(null); }} />Include interview process</label>}
      </div>
      <div className="space-y-1"><Label htmlFor="interview-share-preview">Review public draft</Label><Textarea id="interview-share-preview" rows={7} maxLength={5000} value={content} onChange={(e) => setEdited(e.target.value)} /></div>
      <p className="text-sm text-muted-foreground">Emails, phone numbers and links are removed from the initial draft. Names and other identifying details may remain — review carefully. Private notes, ratings, dates and application links are excluded.</p>
      <Button disabled={!selected.length || !content.trim() || content.length > 5000} onClick={() => {
        try { sessionStorage.setItem("huntbro_feed_draft", JSON.stringify({ ...draft, content })); setOpen(false); void navigate({ to: "/community" }); }
        catch { toast.error("Couldn't prepare the draft. Try again."); }
      }}>Continue to anonymous draft</Button>
    </DialogContent>
  </Dialog>;
}