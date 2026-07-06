const DEFAULT_HOST = "https://huntbro.lovable.app";

const hostInput = document.getElementById("host");
const saveBtn = document.getElementById("save");

chrome.storage.local.get(["huntbroHost"], (res) => {
  hostInput.value = res.huntbroHost || DEFAULT_HOST;
});

hostInput.addEventListener("change", () => {
  chrome.storage.local.set({ huntbroHost: hostInput.value.trim() || DEFAULT_HOST });
});

saveBtn.addEventListener("click", async () => {
  const host = (hostInput.value.trim() || DEFAULT_HOST).replace(/\/$/, "");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url) return;

  const params = new URLSearchParams();
  params.set("url", tab.url);
  if (tab.title) params.set("title", tab.title);

  const target = `${host}/jobs/new?${params.toString()}`;
  await chrome.tabs.create({ url: target });
  window.close();
});
