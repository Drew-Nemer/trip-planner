// The keeping half of offline use, loaded by `sw.js`: it saves the whole trip
// to this phone while there is a connection.
//
// The app answers with a stamp that is the same as long as nothing in the
// household changed. Each copy is kept with the stamp of its moment, so only
// what is out of date is fetched again, and a round that was cut off goes on
// where it stopped.

const PAGES = "pages-v1";
const ASSETS = "assets-v1";
const PHOTOS = "photos-v1";

const HOUSEHOLD = /^\/s\/[\w-]+/;
const TRIP = /^\/s\/[\w-]+\/t\/[\w-]+/;
/** A plan's photo or ticket. The number at the end changes when the photo does. */
const PHOTOS_IN = /\/s\/[\w-]+\/t\/[\w-]+\/photos\/[\w-]+\/[a-z]+\?v=\d+/g;
const MEDIA = "/_next/static/media/";

/**
 * What after the "?" makes a page of its own, by the area of a trip. The rest
 * is only a way of showing the same page. Same list as in `saved-copy.ts`.
 */
const VIEWS = {
  schedule: ["days", "day"],
  packing: ["bag"],
  leaving: ["day"],
  outfits: ["view", "who", "days", "day"],
};

/** Each bag, the calendar however wide, and everything one person wears. */
const MAIN_VIEW = /\/(packing\?|schedule\?|outfits\?(who=[^&]+&)?days=all$)/;

/** Most pages kept of one household. */
const MOST_PAGES = 160;
/** Pages fetched at the same time. */
const LANES = 2;
/** A copy this old is taken again: the weather has moved on. */
const OLD_MS = 6 * 60 * 60 * 1000;
/** The same for one look or day, and for the pages outside this trip. */
const OLD_REST_MS = 24 * 60 * 60 * 1000;
/** A change is brought to every look and day at most this often. */
const VIEWS_MS = 60 * 60 * 1000;
/** The same for the pages outside this trip. */
const OTHERS_MS = 6 * 60 * 60 * 1000;
/** Pictures that keep their name when they change are fetched again after this. */
const PICTURE_MS = 7 * 24 * 60 * 60 * 1000;
/** Files of older releases are thrown away after this. */
const LEFTOVER_MS = 2 * 24 * 60 * 60 * 1000;
/** A page that never says it has come is not waited for longer than this. */
const HOLD_MS = 60 * 1000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let heldUntil = 0;
let fetching = new AbortController();

/**
 * Somebody waits for a page. On a weak signal every page fetched meanwhile to
 * be kept would make that wait longer, so those stop until it has come.
 */
function hold(waiting) {
  heldUntil = waiting ? Date.now() + HOLD_MS : 0;
  if (waiting) fetching.abort();
}

/** Fetches something to keep, once nobody waits, and again if cut short. */
async function fetchToKeep(address, options) {
  for (;;) {
    while (Date.now() < heldUntil) await wait(250);
    if (fetching.signal.aborted) fetching = new AbortController();
    const { signal } = fetching;
    try {
      const response = await fetch(address, {
        ...options,
        priority: "low",
        signal,
      });
      // It is sent in pieces, so wait for the last one too.
      await response.clone().blob();
      return response;
    } catch (fault) {
      if (!signal.aborted) throw fault;
    }
  }
}

/**
 * What to look for when a page is asked for: the page exactly as asked, then
 * ever plainer ones. A look fills the page, whichever day it was opened from.
 * Same rule as `copiesOf` in `saved-copy.ts`.
 */
function copiesOf({ pathname, searchParams }) {
  const area = pathname.split("/")[5];
  const names = searchParams.get("look") ? ["look"] : (VIEWS[area] ?? []);
  const said = names
    .filter((name) => searchParams.get(name))
    .map((name) => `${name}=${encodeURIComponent(searchParams.get(name))}`);
  return [
    ...said.map(
      (_, at) => `${pathname}?${said.slice(0, said.length - at).join("&")}`,
    ),
    pathname,
  ];
}

const keptAs = (url) => copiesOf(url)[0];

/**
 * Pages are sent in pieces, so one that fails halfway, or names a trip that
 * is not there, has already answered "OK". The fault is only in its text.
 */
const wentWrong = (html) => /:E\{\\"digest\\"/.test(html);
const isGone = (html) => html.includes("NEXT_HTTP_ERROR_FALLBACK;404");
const isPage = (response) =>
  response.ok &&
  (response.headers.get("Content-Type") ?? "").includes("text/html");

/**
 * Keeps a page. The copy says of itself when it was made, which is how the
 * app tells it from the page.
 */
async function keepPage(cache, path, html, response) {
  const headers = new Headers(response.headers);
  for (const name of ["Content-Encoding", "Content-Length", "Vary"]) {
    headers.delete(name);
  }
  const at = headers.get("Date") ?? new Date().toUTCString();
  headers.set("Date", at);
  const said = html.replace("<html", `<html data-kept="${at}"`);
  await cache.put(path, new Response(said, { headers }));
}

/** What the household looked like when a page was read, as the page has it. */
const stampIn = (html) => /\\"stamp\\":\\"([\w-]+)\\"/.exec(html)?.[1] ?? "";

const isOld = (response, ms) =>
  Date.now() - Date.parse(response.headers.get("Date") ?? "") > ms;

/** The pictures and letters each built file asks for, once it was read. */
const mediaIn = new Map();

/**
 * Keeps a built file or a picture. What a style sheet asks for belongs to the
 * page. What a script may ask for some day, such as every drawing there is to
 * choose from, goes in `later`.
 */
async function keepFile(file, { used, later }) {
  used.add(file);
  const cache = await caches.open(ASSETS);
  const kept = await cache.match(file);
  const isText = /\.(js|css)$/.test(file);
  let text = null;
  if (!kept || (!file.startsWith("/_next/") && isOld(kept, PICTURE_MS))) {
    const response = await fetchToKeep(file);
    if (!response.ok) return;
    if (isText) text = await response.clone().text();
    await cache.put(file, response);
  } else if (isText && !mediaIn.has(file)) {
    text = await kept.text();
  }
  if (text !== null) {
    const names = text.matchAll(/\/media\/([\w.~-]+\.\w+)/g);
    mediaIn.set(
      file,
      [...names].map(([, name]) => MEDIA + name),
    );
  }
  for (const media of mediaIn.get(file) ?? []) {
    if (file.endsWith(".js")) later.add(media);
    else await keepFile(media, { used, later });
  }
}

/** How often something was forgotten, for what was on its way meanwhile. */
let forgotten = 0;

/** A plan's photo, fetched once. A new one takes the old one's place. */
async function photo(request, get = fetch) {
  const before = forgotten;
  const cache = await caches.open(PHOTOS);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await get(request);
  if (response.ok && before === forgotten) {
    const copy = response.clone();
    await cache.delete(request, { ignoreSearch: true });
    await cache.put(request, copy);
  }
  return response;
}

/** What a round has kept so far, and what can wait until its end. */
const noFiles = () => ({ used: new Set(), later: new Set() });

/** A scene by day and in the evening, upright and wide. */
const drawingsOf = (scene) =>
  ["phone", "phone-evening", "desk", "desk-evening"].map(
    (light) => `/scenery/${scene}-${light}.webp`,
  );

/** Everything a page draws with: built files, scenery and photos. */
async function keepFilesOf(html, household, files) {
  const before = forgotten;
  const named = new Set();
  for (const [, file] of html.matchAll(
    /["'(](\/_next\/static\/[^"'()\\\s<>]+)/g,
  )) {
    named.add(file);
  }
  // Pictures the server makes smaller. The whole one stands in for them all.
  for (const [, name] of html.matchAll(
    /_next%2Fstatic%2Fmedia%2F([\w.~%-]+?)&/g,
  )) {
    named.add(MEDIA + decodeURIComponent(name));
  }
  // A page names only the picture for this light. The path fetches its own,
  // by the name of the scene.
  for (const [file, scene] of html.matchAll(
    /\/scenery\/([a-z-]+?)-(?:card|(?:phone|desk)(?:-evening)?)\.webp/g,
  )) {
    named.add(file);
    for (const drawing of drawingsOf(scene)) named.add(drawing);
  }
  for (const [, scene] of html.matchAll(/scene\\?":\\?"([a-z-]+)/g)) {
    for (const drawing of drawingsOf(scene)) named.add(drawing);
  }
  for (const file of named) await keepFile(file, files);
  for (const [address] of html.matchAll(PHOTOS_IN)) {
    if (!address.startsWith(`${household}/`)) continue;
    if (before !== forgotten) return;
    files.used.add(address);
    await photo(new Request(address), fetchToKeep);
  }
}

/** Files to save elsewhere, not pages, and steps that are only taken once. */
const isNoPage = (path) =>
  /\.(ics|webmanifest)$|\/(copies|join|welcome|photos)(\/|$)/.test(path);

function* linksIn(html, household) {
  for (const [, href] of html.matchAll(/href="(\/s\/[^"#]+)"/g)) {
    const link = new URL(href.replaceAll("&amp;", "&"), location.origin);
    const isOurs = `${link.pathname}/`.startsWith(`${household}/`);
    if (isOurs && !isNoPage(link.pathname)) yield keptAs(link);
  }
}

/** What the household looks like now, or "" when the app doesn't say. */
async function stampOf(household) {
  const response = await fetchToKeep(`${household}/stamp`, {
    cache: "no-store",
  });
  return response.ok ? (await response.json()).stamp : "";
}

const indexOf = (household) => `${household}/kept-index`;

/**
 * Every page known of a household: `[stamp, time]` of its copy, or null while
 * there is none. `trip` is the one that was open last.
 */
async function readIndex(cache, household) {
  const found = await cache.match(indexOf(household));
  return found ? await found.json() : { trip: "", pages: {} };
}

/** Only the newest round counts. It takes over from the one before it. */
let round = 0;

/**
 * Saves what is out of date: the page that is `open`, the `pages` of its
 * trip, that trip's days, bags and looks, and then the pages of the other
 * trips. Their days and bags follow once they are opened. It finds the pages
 * by their links. Stops quietly when the connection goes. `only` saves the
 * open page alone.
 */
async function keep({ open, pages = [], only = false }) {
  const household = HOUSEHOLD.exec(open)?.[0];
  if (!household) return;
  const mine = ++round;
  const cache = await caches.open(PAGES);
  const files = noFiles();
  const tried = new Set();
  try {
    const stamp = await stampOf(household);
    const index = await readIndex(cache, household);
    const know = (path) => {
      index.pages[path] ??= null;
      index.trip ||= TRIP.exec(path)?.[0] ?? "";
    };
    index.trip = TRIP.exec(open)?.[0] ?? index.trip;
    for (const path of [open, household, ...pages]) know(path);

    const rank = (path) => {
      if (path === open) return 0;
      if (path === household) return 1;
      if (pages.includes(path)) return 2;
      const trip = TRIP.exec(path)?.[0];
      if (!trip) return 4;
      return (trip === index.trip ? 2 : 5) + (path.includes("?") ? 1 : 0);
    };
    // Each page costs the app work and the phone data, so after a change only
    // the main pages of this trip follow at once.
    const isDue = (path) => {
      const kept = index.pages[path];
      const isOther = rank(path) > 4;
      const isView = path.includes("?");
      if (!kept) return !(isOther && isView);
      const isMain = rank(path) < 4 && (!isView || MAIN_VIEW.test(path));
      const age = Date.now() - kept[1];
      if (age > (isMain ? OLD_MS : OLD_REST_MS)) return true;
      if (!stamp || kept[0] === stamp) return false;
      if (path === open || isMain) return true;
      return age > (rank(path) < 4 ? VIEWS_MS : OTHERS_MS);
    };
    const next = () => {
      const known = Object.keys(index.pages)
        .sort((one, other) => rank(one) - rank(other))
        .slice(0, MOST_PAGES);
      return known.find(
        (path) => !tried.has(path) && (path === open || !only) && isDue(path),
      );
    };
    const lane = async () => {
      for (;;) {
        const path = mine === round && next();
        if (!path) return;
        tried.add(path);
        const response = await fetchToKeep(path, {
          headers: { Accept: "text/html" },
        });
        const html = await response.text();
        if (mine !== round) return;
        if (response.status === 404 || isGone(html)) {
          delete index.pages[path];
          await cache.delete(path);
        } else if (isPage(response) && !wentWrong(html)) {
          await keepFilesOf(html, household, files);
          await keepPage(cache, path, html, response);
          index.pages[path] = [stampIn(html), Date.now()];
          for (const link of linksIn(html, household)) know(link);
        }
        if (mine !== round) return;
        await cache.put(indexOf(household), Response.json(index));
      }
    };
    await Promise.all(Array.from({ length: LANES }, lane));
    if (only) return;
    for (const file of files.later) {
      if (mine !== round) return;
      await keepFile(file, files);
    }
    const isWhole = Object.keys(index.pages).every(
      (path) => tried.has(path) || !index.pages[path],
    );
    if (mine === round && isWhole) await tidy(cache, household, files.used);
  } catch {
    // No connection, or no room. What was kept so far stays.
  }
}

/**
 * After a round that fetched every page: throws away what no page draws with
 * any more. Another household's copies may still need theirs, so not then.
 */
async function tidy(cache, household, used) {
  const isOther = ({ url }) =>
    HOUSEHOLD.exec(new URL(url).pathname)?.[0] !== household &&
    HOUSEHOLD.test(new URL(url).pathname);
  if ((await cache.keys()).some(isOther)) return;
  for (const [name, ofOurs] of [
    [ASSETS, "/_next/static/"],
    [PHOTOS, `${household}/`],
  ]) {
    const files = await caches.open(name);
    for (const request of await files.keys()) {
      const { pathname, search } = new URL(request.url);
      if (!pathname.startsWith(ofOurs) || used.has(pathname + search)) continue;
      const file = await files.match(request);
      if (file && isOld(file, LEFTOVER_MS)) await files.delete(request);
    }
  }
}

/** Keeps a page that was just opened, so that it isn't fetched twice. */
async function keepOpened(cache, url, response) {
  const before = forgotten;
  const path = keptAs(url);
  if (path !== url.pathname + url.search || !isPage(response)) return;
  const html = await response.text();
  if (before !== forgotten) return;
  if (wentWrong(html) || isGone(html)) return;
  await keepPage(cache, path, html, response);
  const household = HOUSEHOLD.exec(path)?.[0];
  if (!household) return;
  await keepFilesOf(html, household, noFiles());
  const index = await readIndex(cache, household);
  index.pages[path] = [stampIn(html), Date.now()];
  await cache.put(indexOf(household), Response.json(index));
}

/**
 * Throws away the pages and photos kept of one household, or everybody's when
 * someone signs out. Built files and scenery say nothing about a trip.
 */
async function forget(household) {
  // Ends the round that is saving, so that nothing comes back behind this.
  round += 1;
  forgotten += 1;
  fetching.abort();
  if (!household) {
    await Promise.all([PAGES, PHOTOS].map((name) => caches.delete(name)));
    return;
  }
  for (const name of [PAGES, PHOTOS]) {
    const cache = await caches.open(name);
    for (const request of await cache.keys()) {
      const { pathname } = new URL(request.url);
      if (`${pathname}/`.startsWith(`${household}/`)) {
        await cache.delete(request);
      }
    }
  }
}

// What `sw.js` calls.
Object.assign(self, { forget, hold, keep, keepOpened });
