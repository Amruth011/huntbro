import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { markRoutine } from "@/lib/daily-routine";
import { QUESTION_CATEGORIES, questionItems, type QuestionNotes } from "@/lib/interview-questions";

type Row = { id: string; content: string; company: string | null };
type Notes = QuestionNotes & { tips?: string; topics?: string };
const SECONDS = 120;

export function PracticeMode({ rows, onMaster }: { rows: Row[]; onMaster: (r: Row, index: number) => void }) {
  const [company, setCompany] = useState("all");
  const [cat, setCat] = useState("all");
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(SECONDS);
  const [reveal, setReveal] = useState(false);
  const [round, setRound] = useState(0);

  const deck = useMemo(() => rows.flatMap((r) => {
    let d: Notes | null = null; try { d = JSON.parse(r.content); } catch { /* skip */ }
    if (!d?.questions) return [];
    return questionItems(d).filter((q) => !q.mastered).map((q) => ({ ...q, row: r, notes: d! }));
  }).filter((q) => (company === "all" || q.row.company === company) && (cat === "all" || q.category === cat)), [rows, company, cat, round]);
  const companies = [...new Set(rows.map((r) => r.company).filter(Boolean))] as string[];
  const card = deck[i % Math.max(deck.length, 1)];

  useEffect(() => { setLeft(SECONDS); setReveal(false); }, [i, company, cat]);
  useEffect(() => {
    if (!card || reveal || left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left, reveal, card]);

  const next = () => { markRoutine("practice"); setI((n) => n + 1); };
  return (
    <section className="space-y-4 rounded-lg border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap gap-2">
        <Select value={company} onValueChange={(v) => { setCompany(v); setI(0); }}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All companies</SelectItem>{companies.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={cat} onValueChange={(v) => { setCat(v); setI(0); }}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All categories</SelectItem>{QUESTION_CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {!card ? (
        <p className="py-8 text-center text-sm text-muted-foreground">No questions left to practise here. 🎉 Add questions to an interview or pick another filter.</p>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{(i % deck.length) + 1} / {deck.length} · {card.row.company ?? "Interview"}</span>
            <span className={left <= 15 ? "font-semibold text-destructive tabular-nums" : "tabular-nums"}>{left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Time's up"}</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-primary transition-all" style={{ width: `${(left / SECONDS) * 100}%` }} /></div>
          <p className="min-h-24 text-lg font-medium leading-snug sm:text-xl">{card.text}</p>
          <p className="text-xs text-muted-foreground">Answer out loud before revealing your notes.</p>
          {reveal && (
            <div className="space-y-1 rounded-md border bg-muted/40 p-3 text-sm">
              {card.notes.topics && <p><b>Topics:</b> {card.notes.topics}</p>}
              {card.notes.tips ? <p><b>Your notes:</b> {card.notes.tips}</p> : <p className="text-muted-foreground">No notes saved for this interview.</p>}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {!reveal && <Button variant="outline" onClick={() => setReveal(true)}>Reveal my notes</Button>}
            <Button onClick={() => { markRoutine("practice"); onMaster(card.row, card.index); setRound((r) => r + 1); if (card.row.id.startsWith("sample-")) setI((n) => n + 1); }}>✅ Mastered</Button>
            <Button variant="secondary" onClick={next}>🔁 Practise again</Button>
          </div>
        </div>
      )}
    </section>
  );
}
