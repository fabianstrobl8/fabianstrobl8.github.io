self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { title: "Hinweis", body: event.data && event.data.text() }; }
  const title = d.kanal ? `${d.title}` : d.title || "Hinweis";
  event.waitUntil(self.registration.showNotification(title, {
    body: (d.kanal ? d.kanal + "\n" : "") + (d.body || ""),
    tag: d.tag,
    icon: "icon-192.png",
    badge: "icon-192.png",
    data: { url: d.url || "./" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) { if ("focus" in c) { c.focus(); c.postMessage("reload"); return; } }
    return self.clients.openWindow(new URL(event.notification.data.url || "./", self.registration.scope).href);
  })());
});
