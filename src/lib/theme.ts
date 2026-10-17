export type Theme = "light" | "dark";
const KEY = "huntbro-theme";
const WARMTH_KEY = "huntbro-warmth";

export function normalizeWarmth(value: number): number {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : 0;
}

export function getStoredWarmth(): number {
  if (typeof window === "undefined") return 0;
  try { return normalizeWarmth(Number(localStorage.getItem(WARMTH_KEY))); } catch { return 0; }
}

export function setWarmth(value: number) {
  const warmth = normalizeWarmth(value);
  document.documentElement.style.setProperty("--screen-warmth", String(warmth / 100));
  try { localStorage.setItem(WARMTH_KEY, String(warmth)); } catch { /* Apply even when storage is unavailable. */ }
}

export function getStoredTheme(): Theme {
  if (typeof window === "undefined") return "light";
  try { return localStorage.getItem(KEY) === "dark" ? "dark" : "light"; } catch { return "light"; }
}

export function applyTheme(t: Theme) {
  const dark = t === "dark";
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

export function setTheme(t: Theme) {
  applyTheme(t);
  try { localStorage.setItem(KEY, t); } catch { /* Apply even when storage is unavailable. */ }
}

export const THEME_INIT_SCRIPT = `try{var d=localStorage.getItem("${KEY}")==="dark";document.documentElement.classList.toggle("dark",d);document.documentElement.style.colorScheme=d?"dark":"light";var w=Number(localStorage.getItem("${WARMTH_KEY}"));document.documentElement.style.setProperty("--screen-warmth",String((Number.isFinite(w)?Math.min(100,Math.max(0,Math.round(w))):0)/100))}catch(e){}`;
