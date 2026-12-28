// The page's background script. It shows each notification the server
// sends and notes the moment it reached this phone, so the page can say
// how late it was.

const ARRIVALS = "arrivals";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);

/** The notification inside a push, whichever way the browser hands it over. */
function proposed(event) {
  // Newer browsers read the standard message themselves and pass it along.
  if (event.notification) return event.notification;
  try {
    return event.data?.json().notification ?? {};
  } catch {
    return {};
  }
}

async function remember(id, arrived) {
  const cache = await caches.open(ARRIVALS);
  await cache.put(`/arrived/${id}`, new Response(String(arrived)));
}

self.addEventListener("push", (event) => {
  const arrived = Date.now();
  const { title, body, tag, data } = proposed(event);
  event.waitUntil(
    Promise.all([
      // Apple withdraws the permission if a push shows nothing, so always show.
      self.registration.showNotification(title || "Reminder test", {
        body: body || "A notification arrived.",
        tag: tag || undefined,
        data,
      }),
      data?.id ? remember(data.id, arrived).catch(() => {}) : null,
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: "window" });
      if (open.length) return open[0].focus();
      return self.clients.openWindow("/test/");
    })(),
  );
});
