// Loaded by Workbox generateSW via workbox.importScripts
self.addEventListener("push", (event) => {
  let data = { title: "ASM Polytechnic ERP", body: "New notification", url: "/notices" };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    if (event.data) data.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/logo.png",
      badge: "/logo.png",
      tag: data.tag || "erp-notice",
      data: { url: data.url || "/notices" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/notices";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c && typeof c.navigate === "function") {
          c.navigate(targetUrl);
          return c.focus();
        }
      }
      return clients.openWindow(targetUrl);
    })
  );
});
