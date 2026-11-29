import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, FileUp, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/local-db";
import { useAuth } from "@/lib/auth";
import type { Job } from "@/lib/jobs-shared";
import {
  IMPORT_FIELDS, MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, SAMPLE_IMPORT_CSV,
  buildPreview, detectDateOrder, guessColumns, jobKey, parseSpreadsheet,
  type ColumnMap, type DateOrder, type ImportField,
} from "@/lib/job-import";
import { downloadCsv } from "@/lib/export-csv";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const NONE = "none";
const today = () => new Date().toISOString().slice(0, 10);

/** Import past applications from a CSV/TSV exported from Excel, Google Sheets, Notion or another tracker. */
export function ImportJobsDialog({ jobs }: { jobs: Job[] }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [grid, setGrid] = useState<string[][] | null>(null);
  const [map, setMap] = useState<ColumnMap>({});
  const [dateOrder, setDateOrder] = useState<DateOrder>("dmy");
  const [fallbackDate, setFallbackDate] = useState(today);
  const [readError, setReadError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);

  const reset = () => { setGrid(null); setFileName(""); setMap({}); setReadError(""); setFallbackDate(today()); };

  async function readFile(file: File) {
    setReadError("");
    if (/\.(xlsx|xls|numbers)$/i.test(file.name)) {
      setReadError("That's an Excel/Numbers file. In your spreadsheet choose File → Download (or Save as) → CSV, then pick that file here.");
      return;
    }
    if (file.size > MAX_IMPORT_BYTES) { setReadError("That file is over 2 MB. Split it into smaller files and import them one by one."); return; }
    try {
      const rows = parseSpreadsheet(await file.text());
      if (rows.length < 2) throw new Error("The file needs a heading row and at least one application.");
      if (rows.length - 1 > MAX_IMPORT_ROWS) throw new Error(`The file has ${rows.length - 1} rows. Import up to ${MAX_IMPORT_ROWS} at a time.`);
      const header = rows[0] ?? [];
      const guessed = guessColumns(header);
      setGrid(rows);
      setFileName(file.name);
      setMap(guessed);
      const dateCol = guessed.applied_date;
      setDateOrder(dateCol === undefined ? "dmy" : detectDateOrder(rows.slice(1).map((r) => r[dateCol] ?? "")));
    } catch (e) {
      setGrid(null);
      setReadError(e instanceof Error ? e.message : "Couldn't read that file.");
    }
  }

  const existingKeys = useMemo(() => new Set(jobs.map((j) => jobKey(j.company, j.role, j.applied_date))), [jobs]);
  const ready = map.company !== undefined && map.role !== undefined;
  const preview = useMemo(
    () => (grid && ready ? buildPreview(grid, map, { dateOrder, fallbackDate: fallbackDate || today(), existingKeys }) : null),
    [grid, map, ready, dateOrder, fallbackDate, existingKeys],
  );
  const header = grid?.[0] ?? [];
  const issues = preview?.rows.filter((r) => r.errors.length || r.warnings.length || r.duplicate) ?? [];

  async function runImport() {
    if (!user || !preview?.ready.length) return;
    setSaving(true);
    const ids: string[] = [];
    let failed = 0;
    const rows = preview.ready.map((j) => ({ ...j, user_id: user.id }));
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200);
      const { data, error } = await supabase.from("jobs").insert(chunk).select("id");
      if (error) failed += chunk.length; else ids.push(...(data ?? []).map((r) => r.id));
    }
    setSaving(false);
    qc.invalidateQueries({ queryKey: ["jobs"] });
    if (!ids.length) { toast.error("Nothing was imported. Check your connection and try again."); return; }
    const skipped = preview.total - ids.length;
    toast.success(`Imported ${ids.length} application${ids.length === 1 ? "" : "s"}${skipped ? ` · ${skipped} skipped` : ""}${failed ? ` · ${failed} failed to save` : ""}`, {
      duration: 10_000,
      action: {
        label: "Undo",
        onClick: async () => {
          for (let i = 0; i < ids.length; i += 200) await supabase.from("jobs").delete().in("id", ids.slice(i, i + 200));
          qc.invalidateQueries({ queryKey: ["jobs"] });
          toast.success("Import undone");
        },
      },
    });
    setOpen(false);
    reset();
  }

  const setField = (field: ImportField, value: string) =>
    setMap((m) => {
      const next = { ...m };
      if (value === NONE) delete next[field]; else next[field] = Number(value);
      return next;
    });

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"><Upload className="mr-2 h-4 w-4" />Import</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="pr-6">
          <DialogTitle>Import applications from a spreadsheet</DialogTitle>
          <DialogDescription>
            Bring your past applications from Excel, Google Sheets, Notion or another tracker. Save it as a CSV file first — nothing is added until you confirm.
          </DialogDescription>
        </DialogHeader>

        {!grid ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) void readFile(f); }}
              className={cn("flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition-colors", dragging ? "border-primary bg-primary/5" : "border-border hover:bg-muted")}
            >
              <FileUp className="h-8 w-8 text-primary" />
              <span className="text-sm font-medium">Choose a CSV file or drop it here</span>
              <span className="text-xs text-muted-foreground">CSV or TSV · up to {MAX_IMPORT_ROWS} rows · 2 MB</span>
            </button>
            <input ref={inputRef} type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" className="sr-only" aria-label="Spreadsheet file"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void readFile(f); }} />
            {readError && <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{readError}</p>}
            <p className="text-xs text-muted-foreground">
              Needs at least a company and a role column. Not sure of the layout?{" "}
              <button type="button" className="font-medium text-primary underline underline-offset-2" onClick={() => downloadCsv("huntbro-import-sample.csv", "\uFEFF" + SAMPLE_IMPORT_CSV)}>Download a sample file</button>
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="min-w-0 truncate"><span className="font-medium">{fileName}</span> · {grid.length - 1} rows</span>
              <Button variant="ghost" size="sm" onClick={reset}>Choose another file</Button>
            </div>

            <section className="space-y-3">
              <h3 className="text-sm font-semibold">1. Match your columns</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {IMPORT_FIELDS.map((f) => (
                  <div key={f.key} className="space-y-1">
                    <Label htmlFor={`import-${f.key}`} className="text-xs">{f.label}{f.required && <span className="text-destructive"> *</span>}</Label>
                    <Select value={map[f.key] === undefined ? NONE : String(map[f.key])} onValueChange={(v) => setField(f.key, v)}>
                      <SelectTrigger id={`import-${f.key}`} className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>— Not in my file —</SelectItem>
                        {header.map((h, i) => <SelectItem key={i} value={String(i)}>{h.trim() || `Column ${i + 1}`}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {map.applied_date !== undefined && (
                  <div className="space-y-1">
                    <Label htmlFor="import-date-order" className="text-xs">How dates are written</Label>
                    <Select value={dateOrder} onValueChange={(v) => setDateOrder(v as DateOrder)}>
                      <SelectTrigger id="import-date-order" className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="dmy">Day first (31/12/2026)</SelectItem>
                        <SelectItem value="mdy">Month first (12/31/2026)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-1">
                  <Label htmlFor="import-fallback-date" className="text-xs">Date to use when a row has none</Label>
                  <Input id="import-fallback-date" type="date" className="h-9" value={fallbackDate} onChange={(e) => setFallbackDate(e.target.value)} />
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="text-sm font-semibold">2. Check before importing</h3>
              {!preview ? (
                <p role="status" className="text-sm text-muted-foreground">Choose which columns hold the company and the role.</p>
              ) : (
                <>
                  <ul className="grid grid-cols-3 gap-2 text-center" aria-label="Import summary">
                    <li className="rounded-lg border bg-card p-2"><p className="text-lg font-semibold tabular-nums">{preview.ready.length}</p><p className="text-xs text-muted-foreground">Ready</p></li>
                    <li className="rounded-lg border bg-card p-2"><p className="text-lg font-semibold tabular-nums">{preview.duplicates}</p><p className="text-xs text-muted-foreground">Already in HuntBro</p></li>
                    <li className="rounded-lg border bg-card p-2"><p className="text-lg font-semibold tabular-nums">{preview.problems}</p><p className="text-xs text-muted-foreground">Can't import</p></li>
                  </ul>
                  {preview.ready.length > 0 && (
                    <div className="overflow-x-auto rounded-lg border">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-muted"><tr><th className="p-2">Company</th><th className="p-2">Role</th><th className="p-2">Status</th><th className="p-2">Applied</th></tr></thead>
                        <tbody>
                          {preview.ready.slice(0, 6).map((j, i) => (
                            <tr key={i} className="border-t"><td className="p-2">{j.company}</td><td className="p-2">{j.role}</td><td className="p-2 whitespace-nowrap">{j.status}</td><td className="p-2 whitespace-nowrap">{j.applied_date}</td></tr>
                          ))}
                        </tbody>
                      </table>
                      {preview.ready.length > 6 && <p className="border-t p-2 text-xs text-muted-foreground">…and {preview.ready.length - 6} more</p>}
                    </div>
                  )}
                  {issues.length > 0 && (
                    <details className="rounded-lg border p-3 text-xs" open={preview.ready.length === 0}>
                      <summary className="cursor-pointer text-sm font-medium">Notes on {issues.length} row{issues.length === 1 ? "" : "s"}</summary>
                      <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto">
                        {issues.slice(0, 100).map((r) => (
                          <li key={r.record}>
                            <span className="font-medium">Row {r.record}:</span>{" "}
                            {[...r.errors, ...(r.duplicate ? ["already in HuntBro or repeated in this file — skipped"] : []), ...r.warnings].join(" · ")}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </>
              )}
            </section>
          </div>
        )}

        {grid && (
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => { setOpen(false); reset(); }}>Cancel</Button>
            <Button onClick={runImport} disabled={saving || !preview?.ready.length}>
              {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Importing…</> : <><CheckCircle2 className="mr-2 h-4 w-4" />Import {preview?.ready.length ?? 0} application{preview?.ready.length === 1 ? "" : "s"}</>}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
