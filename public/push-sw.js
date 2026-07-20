// Dedicated messaging service worker for Huntbro push notifications.
// This is NOT an app-shell/offline SW — it only handles push + notification clicks.

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "Huntbro", body: event.data ? event.data.text() : "" };
  }
  const title = payload.title || "Huntbro reminder";
  const sound = payload.sound || "chime";
  const options = {
    body: payload.body || "",
    icon: payload.icon || "/notification-icon.png",
    badge: payload.badge || "/notification-badge.png",
    tag: payload.tag || String(Date.now()),
    data: { url: payload.url || "/dashboard", sound, kind: payload.kind || "" },
    requireInteraction: true,
    renotify: true,
    vibrate: [200, 100, 200],
  };
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      // Ask any open app tabs to play the kind-specific sound.
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((list) => {
          for (const c of list) c.postMessage({ type: "huntbro:sound", sound });
        }),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/dashboard";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        try {
          const clientUrl = new URL(client.url);
          const targetUrl = new URL(url, clientUrl.origin);
          if (clientUrl.origin === targetUrl.origin && "focus" in client) {
            client.navigate(targetUrl.href).catch(() => {});
            return client.focus();
          }
        } catch {}
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    }),
  );
});
