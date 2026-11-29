// Turns a spreadsheet (CSV/TSV) of past job applications into rows for the `jobs` table.
// Runs entirely in the browser: parse -> guess columns -> preview -> insert.
import Papa from "papaparse";
import { JOB_TYPES, STATUSES, WORK_MODES } from "@/lib/jobs-shared";

export const MAX_IMPORT_ROWS = 2000;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export const IMPORT_FIELDS = [
  { key: "company", label: "Company", required: true },
  { key: "role", label: "Role / job title", required: true },
  { key: "status", label: "Status", required: false },
  { key: "applied_date", label: "Date applied", required: false },
  { key: "url", label: "Job link", required: false },
  { key: "location", label: "Location", required: false },
  { key: "source", label: "Source", required: false },
  { key: "job_type", label: "Job type", required: false },
  { key: "work_mode", label: "Work mode", required: false },
  { key: "notes", label: "Notes", required: false },
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number]["key"];
export type ColumnMap = Partial<Record<ImportField, number>>;
export type DateOrder = "dmy" | "mdy";

const SYNONYMS: Record<ImportField, string[]> = {
  company: ["company", "company name", "employer", "organization", "organisation", "firm"],
  role: ["role", "job title", "title", "position", "job", "designation", "role title", "job role", "position title"],
  status: ["status", "stage", "application status", "result", "outcome", "progress"],
  applied_date: ["date applied", "applied date", "applied on", "date", "application date", "applied", "submitted", "date submitted"],
  url: ["url", "link", "job link", "job url", "posting", "job posting", "posting url", "apply link"],
  location: ["location", "city", "place"],
  source: ["source", "platform", "applied via", "applied through", "channel", "where", "site"],
  job_type: ["job type", "type", "employment type", "category"],
  work_mode: ["work mode", "mode", "remote", "workplace", "work type", "remote / onsite", "onsite"],
  notes: ["notes", "note", "comments", "comment", "remarks", "details", "description"],
};

const norm = (s: string) => s.toLowerCase().replace(/[_\-:]+/g, " ").replace(/\s+/g, " ").trim();

/** Reads CSV or tab-separated text into a grid of cells. Throws on malformed quoting. */
export function parseSpreadsheet(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const result = Papa.parse<string[]>(clean, { dynamicTyping: false, skipEmptyLines: "greedy" });
  const error = result.errors.find((issue) => issue.code !== "UndetectableDelimiter");
  if (error) throw new Error(`Couldn't read the file (row ${(error.row ?? 0) + 1}): ${error.message}`);
  return result.data.map((row) => row.map((cell) => (cell ?? "").toString()));
}

/** Guesses which spreadsheet column holds each field; exact heading matches win over partial ones. */
export function guessColumns(header: string[]): ColumnMap {
  const heads = header.map(norm);
  const used = new Set<number>();
  const map: ColumnMap = {};
  for (const pass of ["exact", "partial"] as const) {
    for (const f of IMPORT_FIELDS) {
      if (map[f.key] !== undefined) continue;
      const idx = heads.findIndex((h, i) => !used.has(i) && h !== "" && SYNONYMS[f.key].some((s) =>
        pass === "exact" ? h === s : h.includes(s) && s.length >= 4));
      if (idx >= 0) { map[f.key] = idx; used.add(idx); }
    }
  }
  return map;
}

const STATUS_RULES: [RegExp, (typeof STATUSES)[number]][] = [
  [/withdr|i rejected|backed out|pulled out/, "Withdrew"],
  [/offer declined|declined offer|turned down/, "Offer Declined"],
  [/laid off|fired|terminated/, "Fired / Laid Off"],
  [/ghost|no response|no reply|silent|no news/, "Ghosted"],
  [/reject|not selected|declined|unsuccessful|no hire|denied/, "Rejected — Direct"],
  [/joined|accepted|hired|onboard/, "Joined"],
  [/offer/, "Offer"],
  [/final/, "Final Round"],
  [/round 2|r2|second|2nd|onsite|on site/, "Interview R2"],
  [/interview|technical|round|r1|assessment|assignment|test/, "Interview R1"],
  [/screen|hr call|recruiter|shortlist|phone/, "Screening"],
  [/appl|submit|sent|pending|waiting|in review|under review|open/, "Applied"],
];

/** Maps free-text statuses from other trackers onto HuntBro stages. Unknown text returns null. */
export function normalizeStatus(raw: string): (typeof STATUSES)[number] | null {
  const s = norm(raw);
  if (!s) return "Applied";
  const exact = STATUSES.find((x) => norm(x) === s);
  if (exact) return exact;
  for (const [re, status] of STATUS_RULES) if (re.test(s)) return status;
  return null;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const pad = (n: number) => String(n).padStart(2, "0");
function ymd(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null; // e.g. 31 Feb
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Picks day-first or month-first from the dates in the file; defaults to day-first when every date fits both. */
export function detectDateOrder(values: string[]): DateOrder {
  for (const v of values) {
    const m = v.trim().match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})/);
    if (!m) continue;
    if (Number(m[1]) > 12) return "dmy";
    if (Number(m[2]) > 12) return "mdy";
  }
  return "dmy";
}

/** Parses common spreadsheet date formats to YYYY-MM-DD, or null when it isn't a real date. */
export function parseDate(raw: string, order: DateOrder): string | null {
  const v = raw.trim();
  let m = v.match(/^(\d{4})[/.\-](\d{1,2})[/.\-](\d{1,2})/);
  if (m) return ymd(Number(m[1]), Number(m[2]), Number(m[3]));
  m = v.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$/);
  if (m) {
    const a = Number(m[1]), b = Number(m[2]), y = Number(m[3]);
    return order === "dmy" ? ymd(y, b, a) : ymd(y, a, b);
  }
  m = v.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s\-]+([a-z]{3,})\.?,?[\s\-]+(\d{2,4})$/i);
  if (m) { const mo = MONTHS.indexOf(m[2]!.slice(0, 3).toLowerCase()); return mo < 0 ? null : ymd(Number(m[3]), mo + 1, Number(m[1])); }
  m = v.match(/^([a-z]{3,})\.?[\s\-]+(\d{1,2})(?:st|nd|rd|th)?,?[\s\-]+(\d{2,4})$/i);
  if (m) { const mo = MONTHS.indexOf(m[1]!.slice(0, 3).toLowerCase()); return mo < 0 ? null : ymd(Number(m[3]), mo + 1, Number(m[2])); }
  return null;
}

const pickFrom = <T extends string>(list: readonly T[], raw: string): T | null => {
  const s = norm(raw);
  if (!s) return null;
  return list.find((x) => norm(x) === s) ?? list.find((x) => s.includes(norm(x))) ?? null;
};

export const jobKey = (company: string, role: string, date: string) => `${norm(company)}|${norm(role)}|${date}`;

export type ImportJob = {
  company: string; role: string; status: string; applied_date: string;
  url: string | null; location: string | null; source: string | null;
  job_type: string | null; work_mode: string | null; notes: string | null;
};
export type PreviewRow = {
  record: number; job: ImportJob | null; errors: string[]; warnings: string[]; duplicate: boolean;
};
export type ImportPreview = { rows: PreviewRow[]; ready: ImportJob[]; problems: number; duplicates: number; total: number };

/**
 * Validates every data row against the chosen columns.
 * `existingKeys` are company|role|date keys already in the account; repeats are skipped, never overwritten.
 */
export function buildPreview(grid: string[][], map: ColumnMap, opts: {
  dateOrder: DateOrder; fallbackDate: string; existingKeys: Set<string>;
}): ImportPreview {
  const [, ...body] = grid;
  const seen = new Set(opts.existingKeys);
  const rows: PreviewRow[] = [];
  const ready: ImportJob[] = [];
  const cell = (cells: string[], f: ImportField) => {
    const i = map[f];
    return i === undefined ? "" : (cells[i] ?? "").trim();
  };
  body.forEach((cells, index) => {
    if (cells.every((c) => !c.trim())) return;
    const record = index + 2; // spreadsheet row number (header is row 1)
    const errors: string[] = [];
    const warnings: string[] = [];
    const company = cell(cells, "company").slice(0, 200);
    const role = cell(cells, "role").slice(0, 200);
    if (!company) errors.push("Company is empty");
    if (!role) errors.push("Role is empty");

    const rawStatus = cell(cells, "status");
    let status = normalizeStatus(rawStatus);
    if (!status) { warnings.push(`Status "${rawStatus}" not recognised — set to Applied`); status = "Applied"; }

    const rawDate = cell(cells, "applied_date");
    let applied_date = opts.fallbackDate;
    if (rawDate) {
      const parsed = parseDate(rawDate, opts.dateOrder);
      if (parsed) applied_date = parsed; else errors.push(`Date "${rawDate}" isn't a date`);
    }

    let url: string | null = cell(cells, "url") || null;
    if (url && !/^https?:\/\//i.test(url)) {
      if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(url)) url = `https://${url}`;
      else { warnings.push("Job link isn't a web address — left out"); url = null; }
    }
    const rawType = cell(cells, "job_type");
    const job_type = pickFrom(JOB_TYPES, rawType);
    const rawMode = cell(cells, "work_mode");
    const work_mode = pickFrom(WORK_MODES, rawMode) ?? (/(on.?site|office)/i.test(rawMode) ? "Onsite" : null);

    const job: ImportJob = {
      company, role, status, applied_date, url: url ? url.slice(0, 2000) : null,
      location: cell(cells, "location").slice(0, 200) || null,
      source: cell(cells, "source").slice(0, 100) || null,
      job_type, work_mode,
      notes: cell(cells, "notes").slice(0, 5000) || null,
    };
    let duplicate = false;
    if (!errors.length) {
      const key = jobKey(company, role, applied_date);
      if (seen.has(key)) duplicate = true; else { seen.add(key); ready.push(job); }
    }
    rows.push({ record, job: errors.length ? null : job, errors, warnings, duplicate });
  });
  return {
    rows, ready,
    problems: rows.filter((r) => r.errors.length).length,
    duplicates: rows.filter((r) => r.duplicate).length,
    total: rows.length,
  };
}

export const SAMPLE_IMPORT_CSV = [
  "Company,Role,Status,Date applied,Job link,Location,Source,Notes",
  "Acme,Frontend Engineer,Applied,2026-10-02,https://acme.example/jobs/1,Bengaluru,LinkedIn,",
  "Globex,Data Analyst,Interview,05/10/2026,,Remote,Referral,Spoke to hiring manager",
  "Initech,Backend Engineer,Rejected,12 Oct 2026,,Pune,Naukri,",
].join("\r\n");
