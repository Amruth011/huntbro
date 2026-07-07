const SUPABASE_URL = "https://aylilyisvqjbnigqotvy.supabase.co";
const ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF5bGlseWlzdnFqYm5pZ3FvdHZ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA5ODg5MzUsImV4cCI6MjA5NjU2NDkzNX0.-dBGdtusrXKgARw3Q4LHGCVk1ejn4VQLmze96o9-Aww";
const STORAGE_KEY = "sb-aylilyisvqjbnigqotvy-auth-token";
const HOST = "https://huntbro.lovable.app";

const $ = (id) => document.getElementById(id);
const tabTitleEl = $("tabTitle");
const tabUrlEl = $("tabUrl");
const saveBtn = $("saveBtn");
const addBtn = $("addBtn");
const statusEl = $("status");
const warnEl = $("warn");
const openAppBtn = $("openApp");

let activeTab = null;

function isSaveableUrl(u) { return !!u && /^https?:\/\//i.test(u); }

function parseTitle(raw) {
  let t = (raw || "").replace(/\s*[\|·—–]\s*(LinkedIn|Indeed|Naukri|Glassdoor|Wellfound|AngelList|Monster|Foundit|Hirist).*$/i, "");
  t = t.replace(/\s+hiring\s+/i, " - ");
  const m = t.match(/^(.+?)\s+(?:at|@|[-–—|])\s+(.+)$/);
  if (m) return { role: m[1].trim(), company: m[2].trim() };
  return { role: t.trim(), company: "" };
}

function setStatus(msg, kind = "info") {
  statusEl.textContent = msg;
  statusEl.className = `status ${kind}`;
}

async function readSessionFromHuntbroTab() {
  const tabs = await chrome.tabs.query({ url: `${HOST}/*` });
  let tab = tabs[0];
  let opened = false;
  if (!tab) {
    tab = await chrome.tabs.create({ url: `${HOST}/dashboard`, active: false });
    opened = true;
    await new Promise((resolve) => {
      const listener = (tabId, info) => {
        if (tabId === tab.id && info.status === "complete") {
          chrome.tabs.onUpdated.removeListener(listener);
          resolve();
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
    });
    // give app a tick to hydrate the Supabase session into localStorage
    await new Promise((r) => setTimeout(r, 400));
  }
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (key) => localStorage.getItem(key),
      args: [STORAGE_KEY],
    });
    return result ? JSON.parse(result) : null;
  } finally {
    if (opened) chrome.tabs.remove(tab.id).catch(() => {});
  }
}

async function refreshSession(refresh_token) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON_KEY },
    body: JSON.stringify({ refresh_token }),
  });
  if (!r.ok) return null;
  return await r.json();
}

async function getSession() {
  const { session } = await chrome.storage.local.get("session");
  const now = Math.floor(Date.now() / 1000);
  if (session?.access_token && session?.expires_at && session.expires_at > now + 60) {
    return session;
  }
  if (session?.refresh_token) {
    const refreshed = await refreshSession(session.refresh_token);
    if (refreshed?.access_token) {
      await chrome.storage.local.set({ session: refreshed });
      return refreshed;
    }
  }
  const fresh = await readSessionFromHuntbroTab();
  if (fresh?.access_token) {
    await chrome.storage.local.set({ session: fresh });
    return fresh;
  }
  return null;
}

async function insertRow(table, payload, session) {
  const doInsert = async (accessToken) => fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: ANON_KEY,
      Authorization: `Bearer ${accessToken}`,
      Prefer: "return=minimal",
    },
    body: JSON.stringify(payload),
  });
  let res = await doInsert(session.access_token);
  if (res.status === 401 && session.refresh_token) {
    const refreshed = await refreshSession(session.refresh_token);
    if (refreshed?.access_token) {
      await chrome.storage.local.set({ session: refreshed });
      res = await doInsert(refreshed.access_token);
    }
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `Request failed (${res.status})`);
  }
}

async function handle(kind) {
  if (!activeTab || !isSaveableUrl(activeTab.url)) return;
  saveBtn.disabled = true; addBtn.disabled = true;
  setStatus("Working…", "info");
  try {
    const session = await getSession();
    if (!session?.access_token || !session?.user?.id) {
      setStatus("Not signed in. Open HuntBro, sign in, then try again.", "err");
      return;
    }
    const url = activeTab.url;
    const rawTitle = activeTab.title || "";
    const { role, company } = parseTitle(rawTitle);
    if (kind === "save") {
      await insertRow("saved_jobs", {
        user_id: session.user.id,
        title: role || rawTitle || "Untitled",
        company: company || null,
        url,
        status: "Saved",
        priority: "Medium",
      }, session);
      setStatus("Saved to HuntBro ✓", "ok");
    } else {
      await insertRow("jobs", {
        user_id: session.user.id,
        role: role || rawTitle || "Untitled",
        company: company || "—",
        url,
        status: "Applied",
        applied_date: new Date().toISOString().slice(0, 10),
      }, session);
      setStatus("Added as application ✓", "ok");
    }
  } catch (e) {
    setStatus(e.message || "Something went wrong", "err");
  } finally {
    saveBtn.disabled = false; addBtn.disabled = false;
  }
}

saveBtn.addEventListener("click", () => handle("save"));
addBtn.addEventListener("click", () => handle("add"));
openAppBtn.addEventListener("click", () => chrome.tabs.create({ url: `${HOST}/auth` }));

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTab = tab || null;
  tabTitleEl.textContent = tab?.title || "(no title)";
  tabUrlEl.textContent = tab?.url || "(no url)";
  if (isSaveableUrl(tab?.url)) {
    saveBtn.disabled = false;
    addBtn.disabled = false;
  } else {
    warnEl.style.display = "block";
  }
})();
