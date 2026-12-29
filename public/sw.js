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

/** The pictures of "No signal", fetched while there is one. */
const NO_SIGNAL = ["lodge", "night", "night-wide"].map(
  (name) => `/offline/${name}.webp`,
);

self.addEventListener("install", (event) => {
  self.skipWaiting();
  // Without them the page is plainer, which is no reason to do without it.
  event.waitUntil(
    caches
      .open(ASSETS)
      .then((cache) => cache.addAll(NO_SIGNAL))
      .catch(() => {}),
  );
});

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
  if (
    url.pathname.startsWith("/_next/static/") ||
    NO_SIGNAL.includes(url.pathname)
  ) {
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
  if (event.data?.type === "wait") hold(event.data.waiting === true);
});

/**
 * Somebody waits for a page. On a weak signal every page fetched meanwhile to
 * be kept would make that wait longer, so those stop until it is there. A
 * page that never says it is there is not waited for longer than this.
 */
const HOLD_MS = 60 * 1000;
let heldUntil = 0;
let fetching = new AbortController();

function hold(waiting) {
  heldUntil = waiting ? Date.now() + HOLD_MS : 0;
  if (waiting) fetching.abort();
}

/** Fetches something to keep, once nobody waits, and again if cut short. */
async function fetchToKeep(path, headers) {
  for (;;) {
    while (Date.now() < heldUntil) {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if (fetching.signal.aborted) fetching = new AbortController();
    const { signal } = fetching;
    try {
      const response = await fetch(path, { headers, priority: "low", signal });
      // A page is sent in pieces, so wait for the last one too.
      await response.clone().blob();
      return response;
    } catch (fault) {
      if (!signal.aborted) throw fault;
    }
  }
}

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

/** Written here in full, because with no signal nothing can be fetched. */
function notKept(trips) {
  const words = trips
    ? "This page isn’t saved here yet. It opens once you’re connected."
    : "This page opens once you’re connected.";
  const again = `<a class="${trips ? "quiet" : "big"}" href="">Try again</a>`;
  const actions = trips
    ? `<a class="big" href="${trips}">Your saved trips</a>${again}`
    : again;
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>No signal</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100dvh;display:flex;flex-direction:column;overflow:hidden;padding:calc(84px + env(safe-area-inset-top)) 24px calc(28px + env(safe-area-inset-bottom));font:600 16px/22px system-ui,sans-serif;color:#fff;text-align:center;background:url(/offline/night.webp) 0 214px/100% 264px no-repeat,linear-gradient(#15163c,#1f2052 330px,#4c54a3 476px,#7f89c9 540px,#5a62ae)}
h1{margin:0;font:italic 600 34px/38px "Bodoni 72","Bodoni Moda",Didot,Georgia,serif}
p{margin:8px auto 0;max-width:320px}
div{flex:1;display:flex;align-items:end;justify-content:center;padding:16px 0 44px}
img{width:276px;max-height:max(0px,calc(100dvh - 448px));object-fit:contain;object-position:bottom}
a{display:flex;align-items:center;justify-content:center;color:inherit;text-decoration:none}
.big{min-height:58px;border-radius:19px;background:#fff;color:#111114;font-size:17px;font-weight:700}
.quiet{min-height:46px}
nav{width:100%;max-width:342px;margin:0 auto}
@media(min-width:768px){body{background:url(/offline/night-wide.webp) 0 calc(50vh - 13rem)/max(100vw,1300px) auto no-repeat,linear-gradient(#15163c,#1f2052 40vh,#545fa9 calc(50vh - 13rem + max(20.3vw,264px)),#7f89c9 calc(50vh - 9rem + max(20.3vw,264px)),#5a62ae)}}
</style>
<h1>No signal</h1><p>${words}</p><div><img src="/offline/lodge.webp" alt=""></div><nav>${actions}</nav>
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
        await fetchToKeep(path, { Accept: "text/html" }),
      );
      if (html === null) continue;
      keptAt.set(path, Date.now());
      for (const [, file] of html.matchAll(
        /["'(](\/_next\/static\/[^"'()\\\s<>]+)/g,
      )) {
        if (await assets.match(file)) continue;
        const built = await fetchToKeep(file);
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
