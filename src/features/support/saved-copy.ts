import { useEffect, useState } from "react";

/** The name `public/sw.js` keeps pages under. */
const PAGES = "pages-v1";
/** Added to an address to ask the worker for its copy, not a fresh page. */
export const SAVED_PARAM = "saved";

/**
 * What a page is kept under: its path, and for a look on the stage that look.
 * Same rule as `keptAs` in `public/sw.js`.
 */
export function keptAs(pathname: string, search: URLSearchParams): string {
  const look = search.get("look");
  return look ? `${pathname}?look=${encodeURIComponent(look)}` : pathname;
}

/** Asks for the copy of a page, named as `keptAs` names it. */
export const savedHref = (kept: string) =>
  `${kept}${kept.includes("?") ? "&" : "?"}${SAVED_PARAM}`;

/** Whether what is on screen is a saved copy somebody asked for. */
export const isSavedCopy = () =>
  typeof location !== "undefined" &&
  new URLSearchParams(location.search).has(SAVED_PARAM);

/** When this device last kept a copy of a page, or null when it has none. */
export async function savedAt(path: string): Promise<Date | null> {
  // Only there on a secure address, and refused in some private windows.
  if (typeof caches === "undefined" || !navigator.serviceWorker?.controller) {
    return null;
  }
  try {
    const copy = await (await caches.open(PAGES)).match(path, {
      ignoreVary: true,
    });
    const date = copy?.headers.get("Date");
    return date ? new Date(date) : null;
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
