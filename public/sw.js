// Keeps a copy of the trip on this device, so it opens with no signal.
//
// A page that is asked for comes from the app when that answers soon enough,
// and otherwise from the copy, which then brings itself up to date. How the
// copies are made is in `offline-sw.js`.
//
// Only packing ticks can be made without signal, and the page keeps those
// itself. Every other change needs a connection, and the app says so.

// What a reminder does when it arrives, and when it is tapped.
importScripts("/reminders-sw.js", "/offline-sw.js");

/** A plan's photo or ticket. The number at the end changes when the photo does. */
const PHOTO = /^\/s\/[\w-]+\/t\/[\w-]+\/photos\/[\w-]+\/[a-z]+\?v=\d+$/;
/** How long the whole of a page may take before its copy is shown. */
const SLOW_MS = 1200;
/** The same when somebody asked to have the page again. */
const AGAIN_MS = 5000;
/** For how long a slow line is taken to be slow. */
const STILL_SLOW_MS = 60 * 1000;

/** For how long a newer worker lets the one before it finish. */
const HANDOVER_MS = 5000;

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
  // A newer one comes while a page is opening. Safari ends the one before it
  // at once then, together with every file it was fetching for that page.
  if (self.registration.active) event.waitUntil(wait(HANDOVER_MS));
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
  // Coming back from Google. Asked for by a page's helper such as this one,
  // Safari may leave out the cookies, and without them nobody is signed in.
  if (url.pathname.startsWith("/auth/")) return;
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/scenery/") ||
    NO_SIGNAL.includes(url.pathname)
  ) {
    event.respondWith(asset(event));
  } else if (url.pathname === "/_next/image") {
    event.respondWith(smaller(request, url));
  } else if (PHOTO.test(url.pathname + url.search)) {
    event.respondWith(photo(request));
  } else if (request.mode === "navigate") {
    event.respondWith(page(event, url));
  }
});

let slowUntil = 0;
/** A page waited for the app long enough, and is about to ask for its copy. */
let isCopyWanted = false;
/**
 * The other way around: somebody tapped "Refresh". Safari doesn't tell a page
 * that is loaded again from one that is opened (WebKit bug 181285), so the
 * page says it itself.
 */
let isNewestWanted = false;

self.addEventListener("message", (event) => {
  const { data } = event;
  if (data?.type === "keep") event.waitUntil(keep(data));
  if (data?.type === "wait") hold(data.waiting === true);
  if (data?.type === "slow" || data?.type === "newest") {
    isCopyWanted = data.type === "slow";
    isNewestWanted = !isCopyWanted;
  }
  if (data?.type === "forget") {
    const done = () => event.ports[0]?.postMessage("done");
    event.waitUntil(forget(data.household).then(done));
  }
});

/** Built files never change under the same name, so the copy is as good. */
async function asset(event) {
  const { request } = event;
  const cache = await caches.open(ASSETS);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  // Without waiting for all of it, Safari may end this worker halfway, when a
  // newer one is there, and the page gets half a file.
  if (response.ok) {
    event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
  }
  return response;
}

/** A picture the server makes smaller. The whole one, kept here, will do. */
async function smaller(request, { searchParams }) {
  const whole = searchParams.get("url") ?? "";
  const kept = await (await caches.open(ASSETS)).match(whole);
  return kept ?? fetch(request);
}

/** The best copy of a page: as asked for, or else a plainer one. */
async function copyOf(cache, url) {
  for (const path of copiesOf(url)) {
    const copy = await cache.match(path, { ignoreVary: true });
    if (copy) return copy;
  }
}

async function page(event, url) {
  const { request } = event;
  const cache = await caches.open(PAGES);
  const copy = await copyOf(cache, url);
  if (isCopyWanted) slowUntil = Date.now() + STILL_SLOW_MS;
  const isAgain =
    !isCopyWanted &&
    (isNewestWanted ||
      request.cache === "no-cache" ||
      request.cache === "reload");
  isCopyWanted = false;
  isNewestWanted = false;
  const keepThis = (response) =>
    event.waitUntil(keepOpened(cache, url, response.clone()).catch(() => {}));
  if (!copy) {
    try {
      const response = await fetch(request);
      keepThis(response);
      return response;
    } catch {
      return notKept(HOUSEHOLD.exec(url.pathname)?.[0]);
    }
  }
  if (url.searchParams.has("saved")) return copy;
  if (!isAgain && Date.now() < slowUntil) return copy;
  const response = await inTime(request, isAgain ? AGAIN_MS : SLOW_MS);
  if (!response) slowUntil = Date.now() + STILL_SLOW_MS;
  // When the app is down, whatever stands in for it says so in this way.
  if (!response || response.status >= 500) return copy;
  keepThis(response);
  return response;
}

/**
 * The page, if all of it arrives within this time. The first of it comes at
 * once even on a slow line, but that is only the outline.
 */
async function inTime(request, ms) {
  const late = wait(ms).then(() => null);
  const asked = fetch(request);
  const response = await Promise.race([asked, late]).catch(() => null);
  if (!response) {
    asked.then((answer) => answer.body?.cancel()).catch(() => {});
    return null;
  }
  // The way to another page has nothing in it.
  if (!response.body) return response;
  const reader = response.body.getReader();
  const pieces = [];
  for (;;) {
    const piece = await Promise.race([reader.read(), late]).catch(() => null);
    if (!piece) {
      reader.cancel().catch(() => {});
      return null;
    }
    if (piece.done) break;
    pieces.push(piece.value);
  }
  const { status, statusText } = response;
  const headers = new Headers(response.headers);
  headers.delete("Content-Encoding");
  headers.delete("Content-Length");
  return new Response(new Blob(pieces), { status, statusText, headers });
}

/**
 * Written here in full, because with no signal nothing can be fetched. On a
 * page of no household it leads to the trips last opened on this phone, which
 * only the page itself can look up.
 */
function notKept(household) {
  const actions = `<a class="big" id="trips" href="${household ?? "/"}"${household ? "" : " hidden"}>Your saved trips</a><a class="${household ? "quiet" : "big"}" id="again" href="">Try again</a>`;
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>No signal</title>
<style>
*{box-sizing:border-box}
[hidden]{display:none!important}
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
<h1>No signal</h1><p>This page isn’t saved here yet. It opens once you’re connected.</p><div><img src="/offline/lodge.webp" alt=""></div><nav>${actions}</nav>
<script>
addEventListener("online",()=>location.reload());
const last=${household ? "null" : `localStorage.getItem("last-space")`};
if(last)caches.match("/s/"+last,{ignoreVary:true}).then((kept)=>{if(kept){trips.href="/s/"+last;trips.hidden=false;again.className="quiet"}});
</script></html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
