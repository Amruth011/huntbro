import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw, Check, Layers, Timer, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { markRoutine } from "@/lib/daily-routine";
import { QUESTION_CATEGORIES } from "@/lib/interview-questions";
import { interviewFlashcards, filterFlashcards, type PracticeRow } from "@/lib/interview-flashcards";

const SECONDS = 120;

export function PracticeMode({ rows, onRate, sample = false }: {
  rows: PracticeRow[];
  onRate: (row: PracticeRow, index: number, mastered: boolean) => Promise<boolean>;
  sample?: boolean;
}) {
  const [mode, setMode] = useState<"flashcards" | "timed">("flashcards");
  const [company, setCompany] = useState("all");
  const [cat, setCat] = useState("all");
  const [status, setStatus] = useState("practice");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [left, setLeft] = useState(SECONDS);
  const [paused, setPaused] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [sampleRatings, setSampleRatings] = useState<Record<string, boolean>>({});
  const savingRef = useRef(false);
  const returnFocus = useRef(false);
  const flipRef = useRef<HTMLButtonElement>(null);
  const allCards = useMemo(() => interviewFlashcards(rows).map((card) => sample && card.key in sampleRatings
    ? { ...card, mastered: sampleRatings[card.key] ?? false } : card), [rows, sample, sampleRatings]);
  const deck = filterFlashcards(allCards, company, cat, status);
  const companies = [...new Set(rows.map((r) => r.company).filter(Boolean))] as string[];
  const position = Math.max(0, deck.findIndex((card) => card.key === selectedKey));
  const card = deck[position];
  const reveal = !!card && revealedKey === card.key;
  const masteredCount = allCards.filter((item) => item.mastered).length;

  useEffect(() => {
    if (!saving && returnFocus.current) {
      returnFocus.current = false;
      flipRef.current?.focus();
    }
  }, [saving]);
  useEffect(() => { setLeft(SECONDS); setPaused(false); }, [card?.key, mode, company, cat, status]);
  useEffect(() => {
    if (mode !== "timed" || !card || reveal || paused || left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left, reveal, card?.key, mode, paused]);

  const resetCard = () => { setSelectedKey(null); setRevealedKey(null); setError(false); };
  const move = (direction: number) => {
    setSelectedKey(deck[(position + direction + deck.length) % deck.length]?.key ?? null);
    setRevealedKey(null); setError(false);
  };
  const rate = async (mastered: boolean) => {
    if (!card || !reveal || savingRef.current) return;
    savingRef.current = true; setSaving(true); setError(false);
    const nextKey = deck[(position + 1) % deck.length]?.key ?? null;
    try {
      const saved = sample ? true : await onRate(card.row, card.index, mastered);
      if (!saved) { setError(true); return; }
      if (sample) setSampleRatings((old) => ({ ...old, [card.key]: mastered }));
      markRoutine("practice");
      setSelectedKey(nextKey); setRevealedKey(null);
      setLeft(SECONDS); setPaused(false);
      returnFocus.current = true;
    } catch { setError(true); }
    finally { savingRef.current = false; setSaving(false); }
  };

  return (
    <section aria-label="Interview practice" className="space-y-4 border-t pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Practice format" className="flex gap-1">
          <Button aria-pressed={mode === "flashcards"} variant={mode === "flashcards" ? "default" : "outline"} onClick={() => { setMode("flashcards"); setRevealedKey(null); }} disabled={saving} className="min-h-11"><Layers />Flashcards</Button>
          <Button aria-pressed={mode === "timed"} variant={mode === "timed" ? "default" : "outline"} onClick={() => { setMode("timed"); setRevealedKey(null); }} disabled={saving} className="min-h-11"><Timer />Timed</Button>
        </div>
        <p role="status" className="text-sm text-muted-foreground">{masteredCount} of {allCards.length} mastered{sample ? " · Sample session" : ""}</p>
      </div>
      <div className="grid min-w-0 gap-2 sm:grid-cols-3">
        <Select value={company} disabled={saving} onValueChange={(v) => { setCompany(v); resetCard(); }}>
          <SelectTrigger aria-label="Filter flashcards by company" className="min-h-11 w-full min-w-0"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All companies</SelectItem>{companies.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={cat} disabled={saving} onValueChange={(v) => { setCat(v); resetCard(); }}>
          <SelectTrigger aria-label="Filter flashcards by category" className="min-h-11 w-full min-w-0"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All categories</SelectItem>{QUESTION_CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={status} disabled={saving} onValueChange={(v) => { setStatus(v); resetCard(); }}>
          <SelectTrigger aria-label="Filter flashcards by mastery" className="min-h-11 w-full min-w-0"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="practice">Needs practice</SelectItem><SelectItem value="mastered">Mastered</SelectItem><SelectItem value="all">All questions</SelectItem></SelectContent>
        </Select>
      </div>
      {!card ? (
        <div className="space-y-3 py-8 text-center">
          <h3 className="font-medium">{allCards.length && masteredCount === allCards.length && status === "practice" ? "All questions mastered" : "No questions in this selection"}</h3>
          <Button ref={flipRef} variant="outline" className="min-h-11" onClick={() => { setCompany("all"); setCat("all"); setStatus("all"); resetCard(); }}>Review all questions</Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 break-words text-sm text-muted-foreground">{card.row.company ?? "Interview"}{card.notes.role && ` · ${card.notes.role}`}</p>
            <span className="shrink-0 text-sm tabular-nums">{position + 1} / {deck.length}</span>
          </div>
          {mode === "timed" && <div className="flex items-center justify-between border-b pb-2">
            <span role="timer" className="text-sm font-medium tabular-nums">{left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Time’s up"}</span>
            <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={paused ? "Resume timer" : "Pause timer"} title={paused ? "Resume timer" : "Pause timer"} disabled={reveal || left <= 0} onClick={() => setPaused(!paused)}>{paused ? <Play /> : <Pause />}</Button>
          </div>}
          <article aria-label="Current flashcard" className="min-h-72 space-y-4 rounded-lg border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              <span className="rounded border bg-muted px-2 py-1">{QUESTION_CATEGORIES.find((c) => c.value === card.category)?.label}</span>
              {card.mastered && <span className="flex items-center gap-1"><Check className="h-3 w-3" />Mastered</span>}
            </div>
            <h3 className="break-words text-lg font-semibold leading-relaxed sm:text-xl">{card.text}</h3>
            <div id="flashcard-notes" aria-live="polite" className="min-h-28 space-y-3 text-sm">
              {reveal ? <>
                <p className="font-medium">Your interview notes</p>
                <p className="whitespace-pre-wrap break-words text-muted-foreground">{card.notes.tips || "No notes saved for this interview."}</p>
                {card.notes.topics && <p className="break-words"><span className="font-medium">Topics: </span>{card.notes.topics}</p>}
              </> : card.category === "behavioral" ? <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-muted-foreground">
                <dt className="font-medium">Situation</dt><dd>What was happening?</dd>
                <dt className="font-medium">Task</dt><dd>What was your responsibility?</dd>
                <dt className="font-medium">Action</dt><dd>What did you do?</dd>
                <dt className="font-medium">Result</dt><dd>What changed?</dd>
              </dl> : null}
            </div>
            <Button ref={flipRef} variant="outline" className="min-h-11 w-full" aria-expanded={reveal} aria-controls="flashcard-notes" disabled={saving} onClick={() => setRevealedKey(reveal ? null : card.key)}><RotateCcw />{reveal ? "Back to question" : "Flip to notes"}</Button>
          </article>
          {error && <p role="alert" className="text-sm text-destructive">Rating wasn’t saved. Your question is still here; try again.</p>}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" disabled={!reveal || saving} className="min-h-11 px-2" onClick={() => void rate(false)}><RotateCcw />Review again</Button>
            <Button disabled={!reveal || saving} className="min-h-11 px-2" onClick={() => void rate(true)}><Check />{saving ? "Saving…" : "Got it"}</Button>
          </div>
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Previous question" title="Previous question" disabled={saving || deck.length < 2} onClick={() => move(-1)}><ArrowLeft /></Button>
            <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Next question" title="Next question" disabled={saving || deck.length < 2} onClick={() => move(1)}><ArrowRight /></Button>
          </div>
        </div>
      )}
    </section>
  );
}
