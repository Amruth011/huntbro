/* eslint-disable @typescript-eslint/no-explicit-any */
// Local-first data layer: a tiny drop-in replacement for the parts of the
// Supabase client the app uses, backed by the browser (localStorage + IndexedDB).
// Everything stays on the user's device, so the app runs with zero server cost.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const PREFIX = "huntbro-db:";
const LOCAL_USER = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "you@huntbro.local",
  user_metadata: { full_name: "You" },
  app_metadata: {},
  aud: "authenticated",
  created_at: "2026-01-01T00:00:00Z",
} as any;
const LOCAL_SESSION = { user: LOCAL_USER, access_token: "local", expires_at: 9999999999 } as any;

const DEFAULTS: Record<string, Record<string, unknown>> = {
  jobs: { status: "Applied", ctc_currency: "USD", ctc_period: "Annual" },
  resumes: { kind: "resume", source_type: "name" },
  job_events: { kind: "note" },
  saved_jobs: { status: "Saved", priority: "Normal" },
  outreach_targets: { priority: "Medium", status: "To Contact" },
  outreach_log: { channel: "Email", status: "Sent" },
  message_templates: { channel: "Email" },
  notification_log: { ref_stamp: "" },
  agent_runs: { status: "ok" },
};

const isBrowser = () => typeof window !== "undefined";
function readTable(t: string): any[] {
  if (!isBrowser()) return [];
  try {
    return JSON.parse(localStorage.getItem(PREFIX + t) || "[]");
  } catch {
    return [];
  }
}
function writeTable(t: string, rows: any[]) {
  if (isBrowser()) localStorage.setItem(PREFIX + t, JSON.stringify(rows));
}
const uuid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

type Filter = (r: any) => boolean;
const cmp = (a: any, b: any) => (a == null ? -1 : b == null ? 1 : a < b ? -1 : a > b ? 1 : 0);

class Query implements PromiseLike<any> {
  private filters: Filter[] = [];
  private orders: { col: string; asc: boolean }[] = [];
  private lim: number | null = null;
  private mode: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private payload: any = null;
  private singleMode: "one" | "maybe" | null = null;
  private countOpt = false;
  private head = false;
  private conflict = "id";
  constructor(private table: string) {}

  select(_cols?: string, opts?: { count?: string; head?: boolean }) {
    if (opts?.count) this.countOpt = true;
    if (opts?.head) this.head = true;
    return this;
  }
  insert(rows: any) { this.mode = "insert"; this.payload = rows; return this; }
  update(patch: any) { this.mode = "update"; this.payload = patch; return this; }
  upsert(rows: any, opts?: { onConflict?: string }) {
    this.mode = "upsert"; this.payload = rows; if (opts?.onConflict) this.conflict = opts.onConflict; return this;
  }
  delete() { this.mode = "delete"; return this; }
  eq(c: string, v: any) { this.filters.push((r) => r[c] === v); return this; }
  neq(c: string, v: any) { this.filters.push((r) => r[c] !== v); return this; }
  in(c: string, vs: any[]) { this.filters.push((r) => vs.includes(r[c])); return this; }
  is(c: string, v: any) { this.filters.push((r) => (v === null ? r[c] == null : r[c] === v)); return this; }
  not(c: string, op: string, v: any) {
    if (op === "is" && v === null) this.filters.push((r) => r[c] != null);
    else if (op === "eq") this.filters.push((r) => r[c] !== v);
    return this;
  }
  gt(c: string, v: any) { this.filters.push((r) => r[c] != null && r[c] > v); return this; }
  gte(c: string, v: any) { this.filters.push((r) => r[c] != null && r[c] >= v); return this; }
  lt(c: string, v: any) { this.filters.push((r) => r[c] != null && r[c] < v); return this; }
  lte(c: string, v: any) { this.filters.push((r) => r[c] != null && r[c] <= v); return this; }
  ilike(c: string, pat: string) {
    const re = new RegExp("^" + pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$", "i");
    this.filters.push((r) => re.test(String(r[c] ?? ""))); return this;
  }
  or(expr: string) {
    // supports "col.eq.val,col2.is.null" style
    const parts = expr.split(",").map((p) => p.split("."));
    this.filters.push((r) =>
      parts.some(([c, op, ...rest]) => {
        const v = rest.join(".");
        if (op === "is") return v === "null" ? r[c] == null : String(r[c]) === v;
        if (op === "eq") return String(r[c]) === v;
        if (op === "lte") return r[c] != null && r[c] <= v;
        if (op === "gte") return r[c] != null && r[c] >= v;
        return false;
      }),
    );
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) { this.orders.push({ col, asc: opts?.ascending ?? true }); return this; }
  limit(n: number) { this.lim = n; return this; }
  range(from: number, to: number) { this.lim = to + 1; void from; return this; }
  maybeSingle() { this.singleMode = "maybe"; return this; }
  single() { this.singleMode = "one"; return this; }

  private run(): { data: any; error: any; count?: number | null } {
    const all = readTable(this.table);
    const match = (r: any) => this.filters.every((f) => f(r));
    const now = new Date().toISOString();
    let out: any[] = [];

    if (this.mode === "insert" || this.mode === "upsert") {
      const rows = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((r: any) => ({ ...r }));
      for (const r of rows) {
        const keys = this.conflict.split(",").map((k) => k.trim());
        const idx = this.mode === "upsert" ? all.findIndex((x) => keys.every((k) => x[k] === r[k])) : -1;
        if (idx >= 0) {
          all[idx] = { ...all[idx], ...r, updated_at: now };
          out.push(all[idx]);
        } else {
          const row = {
            ...(DEFAULTS[this.table] ?? {}),
            id: uuid(),
            user_id: LOCAL_USER.id,
            created_at: now,
            updated_at: now,
            ...(this.table === "jobs" ? { applied_date: now.slice(0, 10) } : {}),
            ...Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)),
          };
          all.push(row);
          out.push(row);
        }
      }
      writeTable(this.table, all);
    } else if (this.mode === "update") {
      for (let i = 0; i < all.length; i++) {
        if (match(all[i])) {
          all[i] = { ...all[i], ...this.payload, updated_at: now };
          out.push(all[i]);
        }
      }
      writeTable(this.table, all);
    } else if (this.mode === "delete") {
      out = all.filter(match);
      writeTable(this.table, all.filter((r) => !match(r)));
    } else {
      out = all.filter(match);
    }

    if (this.orders.length) {
      out = [...out].sort((a, b) => {
        for (const o of this.orders) {
          const c = cmp(a[o.col], b[o.col]);
          if (c) return o.asc ? c : -c;
        }
        return 0;
      });
    }
    const count = out.length;
    if (this.lim != null) out = out.slice(0, this.lim);
    if (this.singleMode) {
      const row = out[0] ?? null;
      if (!row && this.singleMode === "one") return { data: null, error: { message: "Not found", code: "PGRST116" } };
      return { data: row, error: null };
    }
    return { data: this.head ? null : out, error: null, count: this.countOpt ? count : null };
  }

  then<A = any, B = never>(ok?: ((v: any) => A | PromiseLike<A>) | null, bad?: ((e: any) => B | PromiseLike<B>) | null) {
    let res;
    try {
      res = this.run();
    } catch (e) {
      res = { data: null, error: { message: e instanceof Error ? e.message : "Storage error" } };
    }
    return Promise.resolve(res).then(ok, bad);
  }
}
// ---------- files (IndexedDB) ----------
function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("huntbro-files", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function fileOp<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const r = fn(db.transaction("files", mode).objectStore("files"));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

const storage = {
  from(bucket: string) {
    const k = (p: string) => `${bucket}/${p}`;
    return {
      async upload(path: string, file: Blob, _opts?: unknown) {
        try { await fileOp("readwrite", (s) => s.put(file, k(path))); return { data: { path }, error: null }; }
        catch (e) { return { data: null, error: { message: String(e) } }; }
      },
      async remove(paths: string[]) {
        for (const p of paths) await fileOp("readwrite", (s) => s.delete(k(p))).catch(() => {});
        return { data: null, error: null };
      },
      async download(path: string) {
        const blob = (await fileOp("readonly", (s) => s.get(k(path))).catch(() => null)) as Blob | null;
        if (!blob) return { data: null, error: { message: "File not found on this device" } };
        return { data: blob, error: null };
      },
      async createSignedUrl(path: string, _s: number) {
        const blob = (await fileOp("readonly", (s) => s.get(k(path))).catch(() => null)) as Blob | null;
        if (!blob) return { data: null, error: { message: "File not found on this device" } };
        return { data: { signedUrl: URL.createObjectURL(blob) }, error: null };
      },
    };
  },
};

// ---------- auth (single local user) ----------
const auth = {
  async getSession() { return { data: { session: LOCAL_SESSION }, error: null }; },
  async getUser() { return { data: { user: LOCAL_USER }, error: null }; },
  onAuthStateChange(cb: (e: string, s: any) => void) {
    setTimeout(() => cb("SIGNED_IN", LOCAL_SESSION), 0);
    return { data: { subscription: { unsubscribe() {} } } };
  },
  async signOut() { return { error: null }; },
  async signInWithPassword(_: unknown) { return { data: { session: LOCAL_SESSION, user: LOCAL_USER }, error: null }; },
  async signUp(_: unknown) { return { data: { session: LOCAL_SESSION, user: LOCAL_USER }, error: null }; },
};

export const localSupabase = {
  from: (t: string) => new Query(t),
  storage,
  auth,
} as unknown as SupabaseClient<Database>;

// ---------- backup / restore ----------
export function exportBackup(): string {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)!;
    if (key.startsWith(PREFIX)) data[key.slice(PREFIX.length)] = JSON.parse(localStorage.getItem(key) || "[]");
  }
  return JSON.stringify({ app: "huntbro", version: 1, exported_at: new Date().toISOString(), tables: data }, null, 2);
}
export function importBackup(json: string) {
  const parsed = JSON.parse(json);
  if (parsed?.app !== "huntbro" || typeof parsed.tables !== "object") throw new Error("Not a HuntBro backup file");
  for (const [t, rows] of Object.entries(parsed.tables)) if (Array.isArray(rows)) writeTable(t, rows);
}

// ---------- cloud (user's own free Supabase project) ----------
const CLOUD_URL = "https://dsitjhlqlvkrpbhdqlhk.supabase.co";
const CLOUD_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRzaXRqaGxxbHZrcnBiaGRxbGhrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI5MTI1NTUsImV4cCI6MjEwODQ4ODU1NX0.KOgAgyd8duemaE7Q3GbwZLkD1c3-DOVJGN4dT1AqG8I";

export const supabase = createClient<Database>(CLOUD_URL, CLOUD_ANON_KEY, {
  auth: {
    storage: isBrowser() ? localStorage : undefined,
    persistSession: true,
    autoRefreshToken: true,
    storageKey: "huntbro-auth",
  },
});

const MIGRATE_ORDER = ["jobs", "resumes", "job_events", "saved_jobs", "outreach_targets", "outreach_log", "message_templates"];

/** Uploads any data saved on this device (before accounts existed) into the signed-in account, once. */
export async function migrateLocalToCloud(userId: string): Promise<number> {
  if (!isBrowser()) return 0;
  let moved = 0;
  for (const t of MIGRATE_ORDER) {
    const rows = readTable(t);
    if (!rows.length) continue;
    const mapped = rows.map((r) => (r.user_id === LOCAL_USER.id || r.user_id ? { ...r, user_id: userId } : r));
    if (t === "resumes") {
      for (const r of mapped) {
        if (!r.file_path) continue;
        const blob = (await fileOp("readonly", (s) => s.get(`resumes/${r.file_path}`)).catch(() => null)) as Blob | null;
        if (!blob) continue;
        const newPath = String(r.file_path).replace(LOCAL_USER.id, userId);
        const { error } = await supabase.storage.from("resumes").upload(newPath, blob, { upsert: true });
        if (!error) r.file_path = newPath;
      }
    }
    const { error } = await (supabase.from(t as any) as any).upsert(mapped, { onConflict: "id" });
    if (error) {
      console.warn("Migration failed for", t, error.message);
      continue;
    }
    moved += rows.length;
    localStorage.removeItem(PREFIX + t);
  }
  return moved;
}
