// Keeps a copy of the trip on this device, so it opens with no signal.
//
// Pages are always fetched fresh when there is a connection and the copy is
// only shown when there is none (or the connection is too slow to answer), or
// when somebody asks for it with "?saved".
// Nothing is ever saved from here: changes need a connection, and the app
// says so when one fails.

// What a reminder does when it arrives, and when it is tapped.
importScripts("/reminders-sw.js");

const PAGES = "pages-v1";
const ASSETS = "assets-v1";
const PHOTOS = "photos-v1";
/** A plan's photo or ticket. The number at the end changes when the photo does. */
const PHOTO = /^\/s\/[\w-]+\/t\/[\w-]+\/photos\/[\w-]+\/[a-z]+\?v=\d+$/;
/** How long a page may take before the saved copy is shown instead. */
const SLOW_MS = 5000;
/** Most pages kept in one go: each trip's pages and each of its looks. */
const MOST_PAGES = 80;
/**
 * How old a copy may be before opening another page fetches it again. Without
 * this, every page opened would download the whole trip once more.
 */
const FRESH_MS = 10 * 60 * 1000;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        const isOurs = /^(pages|assets|photos)-/.test(name);
        if (isOurs && ![PAGES, ASSETS, PHOTOS].includes(name)) {
          await caches.delete(name);
        }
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
  if (event.data?.type === "keep") {
    event.waitUntil(keep(event.data.urls, event.data.changed === true));
  }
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

/**
 * Pages are sent in pieces, so one that fails halfway, or names a trip that
 * is not there, has already answered "OK". The fault is only in its text.
 */
const wentWrong = (html) => /:E\{\\"digest\\"/.test(html);

/** Keeps a page, unless it went wrong: then the older copy is worth more. */
async function keepIfGood(cache, path, response) {
  const type = response.headers.get("Content-Type") ?? "";
  if (!response.ok || !type.includes("text/html")) return null;
  const html = await response.clone().text();
  if (wentWrong(html)) return null;
  await cache.put(path, response);
  return html;
}

/**
 * What a page is kept under. A look is a page of its own. Everything else
 * after the "?", such as a day or a filter, is one way of showing the page,
 * and stands on the copy of the plain one. Same rule as `keptAs` in
 * `saved-copy.ts`.
 */
function keptAs(url) {
  const look = url.searchParams.get("look");
  return look
    ? `${url.pathname}?look=${encodeURIComponent(look)}`
    : url.pathname;
}

async function page(event) {
  const { request } = event;
  const cache = await caches.open(PAGES);
  const url = new URL(request.url);
  const path = keptAs(url);
  const kept = async () =>
    (await cache.match(path, { ignoreVary: true })) ??
    (await cache.match(url.pathname, { ignoreVary: true }));
  if (url.searchParams.has("saved")) {
    const copy = await kept();
    if (copy) return copy;
  }
  const fresh = fetch(request).then((response) => {
    if (path === url.pathname + url.search) {
      const copy = response.clone();
      event.waitUntil(keepIfGood(cache, path, copy).catch(() => {}));
    }
    return response;
  });
  try {
    const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS));
    const response = await Promise.race([fresh, slow]);
    // Too slow: show the copy if there is one, else keep waiting.
    return response ?? (await kept()) ?? (await fresh);
  } catch {
    return (await kept()) ?? notKept(await tripsKept(cache, path));
  }
}

/** The list of trips to go back to: the page's own, or the one kept here. */
async function tripsKept(cache, path) {
  const own = /^\/s\/[\w-]+/.exec(path)?.[0];
  if (own) return own;
  const paths = (await cache.keys()).map(({ url }) => new URL(url).pathname);
  return paths.find((kept) => /^\/s\/[\w-]+$/.test(kept));
}

/** Drawn here in full, because with no signal nothing else can be fetched. */
function notKept(trips) {
  const words = trips
    ? "There is no copy of this page on this device yet. Your saved trips still open."
    : "This page needs a connection.";
  const back = trips
    ? `<a class="black" href="${trips}">Your saved trips</a>`
    : "";
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>No signal</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,sans-serif;color:#111114;background:linear-gradient(#6f7fa6,#b9b6cd 45%,#eceaf0 45.2%,#f7f7fa)}
svg{position:fixed;inset:auto 0 55% 0;width:100%;height:22vh}
main{position:relative;width:min(22rem,calc(100% - 2rem));box-sizing:border-box;padding:1.75rem 1.25rem 1.25rem;border-radius:1.5rem;text-align:center;background:rgb(255 255 255/.92);box-shadow:0 26px 44px -16px rgb(34 58 74/.6)}
h1{margin:0 0 .5rem;font:500 1.75rem/1.15 "Bodoni 72",Didot,Georgia,serif}
p{margin:0 0 1.25rem;color:#4a4a55}
a{display:block;margin-top:.5rem;padding:.7rem 1rem;border-radius:99px;border:1px solid rgb(17 17 20/.14);color:inherit;font-weight:600;text-decoration:none}
a.black{background:#111114;color:#fff;border-color:#111114}
</style>
<svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true"><path fill="#55618a" d="M0 100V62l50-34 38 26 52-48 60 56 44-30 48 40 46-30 62 40v18z"/><path fill="#fff" d="M140 6l22 21-14 5-10-6-12 5zM244 32l17 14-12 3-8-5-9 3zM50 28l14 10-10 3-6-4-9 3z"/></svg>
<main><h1>No signal</h1><p>${words}</p>${back}<a href="">Try again</a></main>
<script>addEventListener("online",()=>location.reload())</script></html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

/** Files to save elsewhere, not pages: the calendar and a household's copy. */
const isDownload = (link) =>
  link.endsWith(".ics") || link.endsWith("/copies/file");

/** When each page was last kept. Forgotten when the browser stops the worker. */
const keptAt = new Map();

/**
 * Saves copies of the given pages, the pages of the same household they link
 * to, the built files those pages load and the photos in them. The first page
 * is always fetched. The others are left alone while their copy is recent,
 * unless something was changed. Stops quietly when the connection goes.
 */
async function keep(urls, changed) {
  const pages = await caches.open(PAGES);
  const assets = await caches.open(ASSETS);
  const household = /^\/s\/[\w-]+/.exec(urls[0] ?? "")?.[0];
  if (!household) return;
  const started = Date.now();
  if (changed) keptAt.clear();
  const queue = [...urls];
  const seen = new Set();
  try {
    while (queue.length > 0 && seen.size < MOST_PAGES) {
      const path = queue.shift();
      if (seen.has(path)) continue;
      seen.add(path);
      const recent = started - (keptAt.get(path) ?? 0) < FRESH_MS;
      if (recent && path !== urls[0]) continue;
      const html = await keepIfGood(
        pages,
        path,
        await fetch(path, { headers: { Accept: "text/html" } }),
      );
      if (html === null) continue;
      keptAt.set(path, Date.now());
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
      for (const [, href] of html.matchAll(/href="(\/s\/[^"#]+)"/g)) {
        const link = new URL(href.replaceAll("&amp;", "&"), location.origin);
        const isOurs = `${link.pathname}/`.startsWith(`${household}/`);
        if (isOurs && !isDownload(link.pathname)) queue.push(keptAs(link));
      }
    }
  } catch {
    // No connection. What was kept so far stays.
  }
}
