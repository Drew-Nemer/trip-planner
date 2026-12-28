// The page's background script. It shows each notification the server sends,
// and notes when it reached this phone and when it was tapped, so the page can
// say whether reminders work here.

const NOTES = "arrivals";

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

/** Keeps a note where the page can read it: "arrived" or "tapped". */
async function note(kind, id, details) {
  const cache = await caches.open(NOTES);
  await cache.put(`/${kind}/${id}`, Response.json(details));
}

const windows = () => self.clients.matchAll({ type: "window" });

async function noteArrival(id) {
  const at = Date.now();
  const open = await windows();
  const inView = open.some((page) => page.visibilityState === "visible");
  await note("arrived", id, { at, inView });
}

self.addEventListener("push", (event) => {
  const { title, body, tag, data } = proposed(event);
  event.waitUntil(
    Promise.all([
      // Apple withdraws the permission if a push shows nothing, so always show.
      self.registration.showNotification(title || "Reminder test", {
        body: body || "A notification arrived.",
        tag: tag || undefined,
        data,
      }),
      data?.id ? noteArrival(data.id).catch(() => {}) : null,
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  const id = event.notification.data?.id;
  event.notification.close();
  event.waitUntil(
    (async () => {
      if (id) await note("tapped", id, { at: Date.now() }).catch(() => {});
      const [open] = await windows();
      if (open) return open.focus();
      return self.clients.openWindow("/test/");
    })(),
  );
});
