// The reminder half of the app's background script, loaded by `sw.js`.
//
// It shows each reminder the server sends, and notes when it reached this
// phone and when it was tapped, so the app can say whether reminders work.

/** Read by `src/features/reminders/this-phone.ts`, so both names must agree. */
const REMINDER_NOTES = "reminders-v1";

/** The reminder inside a push, whichever way the browser hands it over. */
function reminderIn(event) {
  // Newer browsers read the standard message themselves and pass it along.
  if (event.notification) return event.notification;
  try {
    return event.data?.json().notification ?? {};
  } catch {
    return {};
  }
}

const openPages = () =>
  self.clients.matchAll({ type: "window", includeUncontrolled: true });

/** Keeps a note where the app can read it: "arrived" or "tapped". */
async function noteReminder(kind, id, details) {
  const cache = await caches.open(REMINDER_NOTES);
  await cache.put(`/${kind}/${id}`, Response.json(details));
}

async function noteArrival(id) {
  const at = Date.now();
  const pages = await openPages();
  const inView = pages.some((page) => page.visibilityState === "visible");
  await noteReminder("arrived", id, { at, inView });
}

self.addEventListener("push", (event) => {
  const { title, body, tag, data } = reminderIn(event);
  event.waitUntil(
    Promise.all([
      // An iPhone takes the permission back if a push shows nothing.
      self.registration.showNotification(title || "Trip reminder", {
        body: body || "Open your trip to see what is next.",
        tag: tag || undefined,
        icon: "/icons/icon-192.png",
        data,
      }),
      // Only the test is looked for afterwards.
      data?.test ? noteArrival(data.test).catch(() => {}) : null,
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  const { test, open } = event.notification.data ?? {};
  event.notification.close();
  event.waitUntil(
    (async () => {
      if (test) await noteReminder("tapped", test, {}).catch(() => {});
      const to = new URL(open || "/", self.location.origin);
      // Never lead anywhere but this app.
      if (to.origin !== self.location.origin) return;
      const pages = await openPages();
      // Already on that page: bring it forward and leave what is typed alone.
      const there = pages.find(
        (page) => new URL(page.url).pathname === to.pathname,
      );
      if (there) return there.focus();
      return self.clients.openWindow(to.href);
    })(),
  );
});
