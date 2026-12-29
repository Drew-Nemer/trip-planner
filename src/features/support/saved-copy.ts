import { useEffect, useState } from "react";

/** The name `public/sw.js` keeps pages under. */
const PAGES = "pages-v1";
/** Added to an address to ask the worker for its copy, not a fresh page. */
export const SAVED_PARAM = "saved";

/**
 * What after the "?" makes a page of its own, by the area of a trip. The rest
 * is only a way of showing the same page: the calendar goes to its day by
 * itself. Same list as in `public/offline-sw.js`.
 */
const VIEWS: Partial<Record<string, string[]>> = {
  schedule: ["days"],
  packing: ["bag"],
  leaving: ["day"],
  outfits: ["view", "who", "days"],
};

/**
 * What to look for when a page is asked for: the page exactly as asked, then
 * ever plainer ones. A look fills the page, whichever day it was opened from.
 * For one day of the wardrobe all days stand in, which go to that day.
 * Same rule as `copiesOf` in `public/offline-sw.js`.
 */
export function copiesOf(pathname: string, search: URLSearchParams): string[] {
  const area = pathname.split("/")[5];
  const names = search.get("look") ? ["look"] : (VIEWS[area] ?? []);
  const isOneDay = area === "outfits" && search.get("day");
  const said = names.flatMap((name) => {
    const value = name === "days" && isOneDay ? "all" : search.get(name);
    return value ? [`${name}=${encodeURIComponent(value)}`] : [];
  });
  return [
    ...said.map(
      (_, at) => `${pathname}?${said.slice(0, said.length - at).join("&")}`,
    ),
    pathname,
  ];
}

/** What a page is kept under. */
export const keptAs = (pathname: string, search: URLSearchParams): string =>
  copiesOf(pathname, search)[0];

/**
 * Asks for the copy of a page. The rest of the address stays: the copy goes
 * to the day in it.
 */
export function savedHref(pathname: string, search: URLSearchParams): string {
  const query = new URLSearchParams(search);
  query.set(SAVED_PARAM, "1");
  return `${pathname}?${query}`;
}

/** The way back from there, to the page itself. */
export function latestHref(pathname: string, search: URLSearchParams): string {
  const query = new URLSearchParams(search);
  query.delete(SAVED_PARAM);
  return query.size > 0 ? `${pathname}?${query}` : pathname;
}

/** Whether what is on screen is a saved copy somebody asked for. */
export const isSavedCopy = () =>
  typeof location !== "undefined" &&
  new URLSearchParams(location.search).has(SAVED_PARAM);

/**
 * When this device last kept a copy of a page, or null when it has none.
 * Takes the first there is of `copiesOf`, as the worker does, or only the
 * page exactly as asked.
 */
export async function savedAt(
  path: string,
  { exactly = false } = {},
): Promise<Date | null> {
  // Only there on a secure address, and refused in some private windows.
  if (typeof caches === "undefined" || !navigator.serviceWorker?.controller) {
    return null;
  }
  try {
    const pages = await caches.open(PAGES);
    const [pathname, search] = path.split("?");
    const paths = copiesOf(pathname, new URLSearchParams(search));
    for (const one of exactly ? paths.slice(0, 1) : paths) {
      const copy = await pages.match(one, { ignoreVary: true });
      const date = copy?.headers.get("Date");
      if (date) return new Date(date);
    }
    return null;
  } catch {
    return null;
  }
}

export function useSavedAt(path: string | null): Date | null {
  const [found, setFound] = useState<{ path: string; at: Date | null }>();
  useEffect(() => {
    if (!path) return;
    let current = true;
    savedAt(path).then((at) => current && setFound({ path, at }));
    return () => {
      current = false;
    };
  }, [path]);
  return found && found.path === path ? found.at : null;
}

/** "6:12 PM" today, "Dec 27, 6:12 PM" before that, in the phone's own time. */
export function savedTime(at: Date, now = new Date()): string {
  const time = at.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  if (at.toDateString() === now.toDateString()) return time;
  const day = at.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  return `${day}, ${time}`;
}
