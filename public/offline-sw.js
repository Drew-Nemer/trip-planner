// The keeping half of offline use, loaded by `sw.js`: it saves the whole trip
// to this phone while there is a connection.
//
// The app answers with a stamp that is the same as long as nothing in the
// household changed, and one for each trip. Each copy is kept with the stamp of
// its moment, so only what is out of date is fetched again, and a round that
// was cut off goes on where it stopped.
//
// Every page costs the app work and the phone data. So after a change only the
// open page is saved at once, and the others when the changes have stopped.

const PAGES = "pages-v1";
const ASSETS = "assets-v1";
const PHOTOS = "photos-v1";

const HOUSEHOLD = /^\/s\/[\w-]+/;
const TRIP = /^\/s\/[\w-]+\/t\/[\w-]+/;
/** A plan's photo or ticket. The number at the end changes when the photo does. */
const PHOTOS_IN = /\/s\/[\w-]+\/t\/[\w-]+\/photos\/[\w-]+\/[a-z]+\?v=\d+/g;

/**
 * What after the "?" makes a page of its own, by the area of a trip. The rest
 * is only a way of showing the same page: the calendar goes to its day by
 * itself. Same list as in `saved-copy.ts`.
 */
const VIEWS = {
  schedule: ["days"],
  packing: ["bag"],
  leaving: ["day"],
  outfits: ["view", "who", "days"],
};

/** Most pages kept of one household. */
const MOST_PAGES = 160;
/** Pages fetched at the same time. */
const LANES = 2;
/** A copy this old is taken again: the weather has moved on. */
const OLD_MS = 6 * 60 * 60 * 1000;
/** The same for one look or another view of a page, and for the other trips. */
const OLD_VIEW_MS = 24 * 60 * 60 * 1000;
const OLD_OTHER_MS = 3 * 24 * 60 * 60 * 1000;
/** A change is brought to every look and view at most this often. */
const VIEWS_MS = 60 * 60 * 1000;
/** Those that follow every change: each bag, the calendar, the wardrobe. */
const MAIN_VIEW = /\/(packing\?|schedule\?|outfits\?(who=[^&]+&)?days=all$)/;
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
 * For one day of the wardrobe all days stand in, which go to that day.
 * Same rule as `copiesOf` in `saved-copy.ts`.
 */
function copiesOf({ pathname, searchParams }) {
  const area = pathname.split("/")[5];
  const names = searchParams.get("look") ? ["look"] : (VIEWS[area] ?? []);
  const isOneDay = area === "outfits" && searchParams.get("day");
  const saidOf = (name) =>
    name === "days" && isOneDay ? "all" : searchParams.get(name);
  const said = names
    .filter(saidOf)
    .map((name) => `${name}=${encodeURIComponent(saidOf(name))}`);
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
  // For one try only: Packing's copy stays as R1 made it.
  const before = /\/packing(\?|$)/.test(path) && (await cache.match(path));
  if (before && /window%2C%22R1%22/.test(await before.text())) return;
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

const isText = (file) => /\.(js|css)$/.test(file);

/** What each built file asks for, once it was read. */
const namedIn = new Map();
/**
 * The pictures and letters a built file names lie beside the scripts and style
 * sheets. Where that is depends on who built the app: Vercel adds a folder of
 * its own. What reads a picture lies there too, and is far too much to keep.
 */
const MEDIA =
  /\/media\/([\w.~-]+\.(?:webp|png|jpe?g|avif|gif|svg|ico|woff2?))\b/g;
/** Scripts that a script fetches once they are wanted, such as a panel's. */
const LATE = /\bstatic\/(?:[\w-]+\/)*chunks\/[\w.~-]+\.(?:js|css)\b/g;

function* namesIn(file, text) {
  const beside = `${file.split("/chunks/")[0]}/media/`;
  for (const [, name] of text.matchAll(MEDIA)) yield beside + name;
  for (const [name] of text.matchAll(LATE)) yield `/_next/${name}`;
}

/**
 * Keeps a built file or a picture. What a style sheet asks for belongs to the
 * page. What a script may ask for some day, such as the code of a panel or
 * every drawing there is to choose from, goes in `later`.
 */
async function keepFile(file, { used, later }) {
  // Every page names the same letters and scripts. Once a round is enough.
  if (used.has(file)) return;
  used.add(file);
  const cache = await caches.open(ASSETS);
  const kept = await cache.match(file);
  let text = null;
  if (!kept || (!file.startsWith("/_next/") && isOld(kept, PICTURE_MS))) {
    const response = await fetchToKeep(file);
    if (!response.ok) return;
    if (isText(file)) text = await response.clone().text();
    await cache.put(file, response);
  } else if (isText(file) && !namedIn.has(file)) {
    text = await kept.text();
  }
  if (text !== null) namedIn.set(file, [...new Set(namesIn(file, text))]);
  for (const named of namedIn.get(file) ?? []) {
    if (file.endsWith(".js")) later.add(named);
    else await keepFile(named, { used, later });
  }
}

/**
 * What can still be kept of `later`. Code goes first: without a drawing there
 * is a gap, without its code a panel does not open.
 */
function nextOf({ used, later }) {
  const left = [...later].filter((file) => !used.has(file));
  return left.find(isText) ?? left[0];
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
    try {
      await cache.delete(request, { ignoreSearch: true });
      await cache.put(request, copy);
    } catch {
      // No room left on the phone. The photo itself has come, so show it.
    }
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

/** The built files a page names. */
const builtFor = (html) =>
  new Set(
    [...html.matchAll(/["'(](\/_next\/static\/[^"'()\\\s<>]+)/g)].map(
      ([, file]) => file,
    ),
  );

/** Everything a page draws with: built files, scenery and photos. */
async function keepFilesOf(html, household, files) {
  const before = forgotten;
  const named = builtFor(html);
  // Pictures the server makes smaller. The whole one stands in for them all.
  for (const [, file] of html.matchAll(
    /(%2F_next%2Fstatic%2F(?:[\w.~-]+%2F)*media%2F[\w.~%-]+?)&/g,
  )) {
    named.add(decodeURIComponent(file));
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

/** What the household and each trip look like now, if the app says so. */
async function stampsOf(household) {
  const response = await fetchToKeep(`${household}/stamp`, {
    cache: "no-store",
  });
  const { stamp = "", trips = {} } = response.ok ? await response.json() : {};
  /** The one that says whether this page has changed. */
  const of = (path) => trips[TRIP.exec(path)?.[0].split("/")[4]] ?? stamp;
  return { stamp, of };
}

const indexOf = (household) => `${household}/kept-index`;

/**
 * Every page known of a household: `[stamp, time]` of its copy, or null while
 * there is none. `trip` is the one that was open last, and `owed` are the
 * files those pages may still ask for, until a round has kept them all.
 */
async function readIndex(cache, household) {
  const found = await cache.match(indexOf(household));
  return found ? await found.json() : { trip: "", pages: {} };
}

/** Only the newest round counts. It takes over from the one before it. */
let round = 0;
/** What a round that was cut short was for. The next page to open goes on. */
let cutShort = null;
/** Pages left right after a change, whose copies are from before it. */
const behind = new Set();

/**
 * Saves the page that is `open`, the `pages` of its trip and that trip's days,
 * bags and looks, and then the plain pages of the other trips. It finds the
 * pages by their links. Stops quietly when the connection goes. How much of
 * it, `when` says:
 *
 * - `saved`: something was just changed. The open page, and any that was
 *   `left` too soon after a change.
 * - `opened`: also what this trip has no copy of yet, or an old one.
 * - `settled`: everything that is out of date. The changes have stopped.
 * - `leaving`: the same, but not the other trips. The phone is put away.
 */
async function keep({ open, pages = [], left = [], when = "settled" }) {
  const household = HOUSEHOLD.exec(open)?.[0];
  if (!household) return;
  const justLeft = left.filter((path) => path.startsWith(`${household}/`));
  for (const path of justLeft) behind.add(path);
  const mine = ++round;
  const much = (when === "opened" && cutShort) || when;
  if (much === "settled" || much === "leaving") cutShort = much;
  const cache = await caches.open(PAGES);
  const files = noFiles();
  const tried = new Set();
  let hasFailed = false;
  try {
    const stamps = await stampsOf(household);
    const index = await readIndex(cache, household);
    for (const file of index.owed ?? []) files.later.add(file);
    const know = (path) => {
      index.pages[path] ??= null;
      index.trip ||= TRIP.exec(path)?.[0] ?? "";
    };
    index.trip = TRIP.exec(open)?.[0] ?? index.trip;
    for (const path of [open, household, ...justLeft, ...pages]) know(path);
    // A page says what the household looked like. If that is still so, then so
    // is its trip, and a change in another trip won't matter to it.
    for (const [path, kept] of Object.entries(index.pages)) {
      if (kept && stamps.stamp && kept[0] === stamps.stamp) {
        kept[0] = stamps.of(path);
      }
    }

    const rank = (path) => {
      if (path === open) return 0;
      if (path === household || behind.has(path)) return 1;
      if (pages.includes(path)) return 2;
      const trip = TRIP.exec(path)?.[0];
      if (!trip) return 4;
      return (trip === index.trip ? 2 : 5) + (path.includes("?") ? 1 : 0);
    };
    /** Whether its copy will do. After a change it still does for a while. */
    const isGood = (path, oldMs, behindMs) => {
      const kept = index.pages[path];
      if (!kept) return false;
      const age = Date.now() - kept[1];
      // Without a stamp there is only the age to go by.
      const isSame = !stamps.stamp || kept[0] === stamps.of(path);
      return isSame ? age <= oldMs : age < Math.min(oldMs, behindMs);
    };
    const isDue = (path) => {
      if (path === open || behind.has(path)) return !isGood(path, OLD_MS, 0);
      if (much === "saved") return false;
      const isView = path.includes("?");
      if (rank(path) > 4) {
        // The bags and looks of another trip follow once it is opened.
        const isWanted = much === "settled" && (index.pages[path] || !isView);
        return isWanted && !isGood(path, OLD_OTHER_MS, VIEWS_MS);
      }
      const oldMs = isView ? OLD_VIEW_MS : OLD_MS;
      if (much === "opened") return !isGood(path, oldMs, oldMs);
      const isMain = !isView || MAIN_VIEW.test(path);
      return !isGood(path, oldMs, isMain ? 0 : VIEWS_MS);
    };
    const next = () => {
      const known = Object.keys(index.pages)
        .sort((one, other) => rank(one) - rank(other))
        .slice(0, MOST_PAGES);
      return known.find((path) => !tried.has(path) && isDue(path));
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
          behind.delete(path);
          const stamp = stampIn(html);
          const isNow = stamp !== "" && stamp === stamps.stamp;
          index.pages[path] = [isNow ? stamps.of(path) : stamp, Date.now()];
          for (const link of linksIn(html, household)) know(link);
        } else {
          hasFailed = true;
        }
        if (mine !== round) return;
        index.owed = [...files.later];
        await cache.put(indexOf(household), Response.json(index));
      }
    };
    await Promise.all(Array.from({ length: LANES }, lane));
    if (much === "saved") return;
    for (let file = nextOf(files); file; file = nextOf(files)) {
      if (mine !== round) return;
      await keepFile(file, files);
    }
    const isWhole = Object.keys(index.pages).every(
      (path) => tried.has(path) || !index.pages[path],
    );
    if (mine !== round) return;
    cutShort = null;
    if (index.owed?.length) {
      index.owed = [];
      await cache.put(indexOf(household), Response.json(index));
    }
    // What a page that failed draws with isn't known, so nothing goes then.
    if (isWhole && !hasFailed) await tidy(cache, household, files.used);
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
  if (wentWrong(html) || isGone(html)) return;
  const household = HOUSEHOLD.exec(path)?.[0];
  const files = noFiles();
  // After a release its scripts are new too, and may not come on a weak
  // signal. Without them it answers no tap, so the older copy stays till then.
  if (household) {
    const assets = await caches.open(ASSETS);
    for (const file of builtFor(html)) {
      if (!isText(file)) continue;
      await keepFile(file, files);
      if (!(await assets.match(file))) return;
    }
  }
  if (before !== forgotten) return;
  await keepPage(cache, path, html, response);
  if (!household) return;
  await keepFilesOf(html, household, files);
  const index = await readIndex(cache, household);
  index.owed = [...new Set([...(index.owed ?? []), ...files.later])];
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
  cutShort = null;
  behind.clear();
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
