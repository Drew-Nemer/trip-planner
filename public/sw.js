// Keeps a copy of the trip on this device, so it opens with no signal.
//
// Pages are always fetched fresh when there is a connection and the copy is
// only shown when there is none (or the connection is too slow to answer).
// Nothing is ever saved from here: changes need a connection, and the app
// says so when one fails.

const PAGES = "pages-v1";
const ASSETS = "assets-v1";
const PHOTOS = "photos-v1";
/** A plan's photo or ticket. The number at the end changes when the photo does. */
const PHOTO = /^\/s\/[\w-]+\/t\/[\w-]+\/photos\/[\w-]+\/[a-z]+\?v=\d+$/;
/** How long a page may take before the saved copy is shown instead. */
const SLOW_MS = 5000;
/** Most pages kept in one go: a trip's tabs and each outfit's screen. */
const MOST_PAGES = 40;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (![PAGES, ASSETS, PHOTOS].includes(name)) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(asset(request));
  } else if (PHOTO.test(url.pathname + url.search)) {
    event.respondWith(photo(request));
  } else if (request.mode === "navigate") {
    event.respondWith(page(event));
  }
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "keep") event.waitUntil(keep(event.data.urls));
});

/** Built files never change under the same name, so the copy is as good. */
async function asset(request) {
  const cache = await caches.open(ASSETS);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

/** A plan's photo, fetched once. A new one takes the old one's place. */
async function photo(request) {
  const cache = await caches.open(PHOTOS);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    await cache.delete(request, { ignoreSearch: true });
    await cache.put(request, copy);
  }
  return response;
}

async function page(event) {
  const { request } = event;
  const cache = await caches.open(PAGES);
  const path = new URL(request.url).pathname;
  const fresh = fetch(request).then((response) => {
    if (response.ok) event.waitUntil(cache.put(path, response.clone()));
    return response;
  });
  const kept = () => cache.match(path, { ignoreVary: true });
  try {
    const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS));
    const response = await Promise.race([fresh, slow]);
    // Too slow: show the copy if there is one, else keep waiting.
    return response ?? (await kept()) ?? (await fresh);
  } catch {
    return (await kept()) ?? notKept();
  }
}

function notKept() {
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>No signal</title><body style="font:16px/1.5 system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#eef1f5;color:#17212b"><main style="max-width:22rem;padding:1.25rem"><h1 style="font-size:1.75rem;margin:0 0 .5rem">No signal</h1><p>This page has not been opened on this device yet, so there is no saved copy of it. Go back, or try again when you have a connection.</p><p><a href="" style="color:inherit;font-weight:600">Try again</a></p></main>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

/**
 * Saves fresh copies of the given pages, the pages of the same household
 * they link to, the built files those pages load and the photos in them.
 * Stops quietly when the connection goes.
 */
async function keep(urls) {
  const pages = await caches.open(PAGES);
  const assets = await caches.open(ASSETS);
  const household = /^\/s\/[\w-]+/.exec(urls[0] ?? "")?.[0];
  if (!household) return;
  const queue = [...urls];
  const seen = new Set();
  try {
    while (queue.length > 0 && seen.size < MOST_PAGES) {
      const path = queue.shift();
      if (seen.has(path)) continue;
      seen.add(path);
      const response = await fetch(path, { headers: { Accept: "text/html" } });
      const type = response.headers.get("Content-Type") ?? "";
      if (!response.ok || !type.includes("text/html")) continue;
      const html = await response.clone().text();
      await pages.put(path, response);
      for (const [, file] of html.matchAll(
        /["'(](\/_next\/static\/[^"'()\\\s<>]+)/g,
      )) {
        if (await assets.match(file)) continue;
        const built = await fetch(file);
        if (built.ok) await assets.put(file, built);
      }
      for (const [address] of html.matchAll(
        /\/s\/[\w-]+\/t\/[\w-]+\/photos\/[\w-]+\/[a-z]+\?v=\d+/g,
      )) {
        if (address.startsWith(household)) await photo(new Request(address));
      }
      for (const [, link] of html.matchAll(/href="(\/s\/[^"#?]+)"/g)) {
        if (link.startsWith(household) && !link.endsWith(".ics")) {
          queue.push(link);
        }
      }
    }
  } catch {
    // No connection. What was kept so far stays.
  }
}
