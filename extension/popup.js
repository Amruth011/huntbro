const DEFAULT_HOST = "https://huntbro.lovable.app";

const hostInput = document.getElementById("host");
const saveBtn = document.getElementById("save");
const tabTitleEl = document.getElementById("tabTitle");
const tabUrlEl = document.getElementById("tabUrl");
const warnEl = document.getElementById("warn");

let activeTab = null;

chrome.storage.local.get(["huntbroHost"], (res) => {
  hostInput.value = res.huntbroHost || DEFAULT_HOST;
});

hostInput.addEventListener("change", () => {
  chrome.storage.local.set({ huntbroHost: hostInput.value.trim() || DEFAULT_HOST });
});

function isSaveableUrl(url) {
  if (!url) return false;
  return /^https?:\/\//i.test(url);
}

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTab = tab || null;
  const url = tab?.url || "";
  const title = tab?.title || "";
  tabTitleEl.textContent = title || "(no title)";
  tabUrlEl.textContent = url || "(no url)";
  if (isSaveableUrl(url)) {
    saveBtn.disabled = false;
  } else {
    warnEl.style.display = "block";
  }
})();

saveBtn.addEventListener("click", async () => {
  if (!activeTab || !isSaveableUrl(activeTab.url)) return;
  const host = (hostInput.value.trim() || DEFAULT_HOST).replace(/\/$/, "");
  const params = new URLSearchParams();
  params.set("url", activeTab.url);
  if (activeTab.title) params.set("title", activeTab.title);
  const target = `${host}/jobs/new?${params.toString()}`;
  await chrome.tabs.create({ url: target });
  window.close();
});
