import { useEffect } from "react";

/**
 * Back closes the panel in front, as people expect of anything that covers a
 * page, instead of leaving the page with it.
 *
 * The browser has no event for "Back was pressed" that can be refused, so the
 * first panel to open on a page puts a second history entry of the same page
 * on top. Back then lands on the one under it, still on the page, and this
 * closes the panel. The extra entry stays for the next panel. With no panel
 * open, Back passes over both in one press, so nobody notices them.
 */

type Seen = { state: unknown; href: string };

/** Newer than TypeScript's list of what a browser has. */
type WithNavigation = {
  navigation?: EventTarget & { currentEntry: NavigationHistoryEntry | null };
};
const navigation = () => (window as WithNavigation).navigation;
const entry = () => navigation()?.currentEntry?.key ?? "";

/** How to close each open panel, the one in front last. */
const open: (() => void)[] = [];
/** Each extra entry, with the entry it lies on. */
const under = new Map<string, string>();
/** Where we are now, and what the router last wrote down there. */
let here = "";
let seen: Seen | null = null;

function look() {
  here = entry();
  seen = { state: window.history.state, href: window.location.href };
}

/** Puts the extra entry on top, unless it is there already. */
function cover() {
  if (under.has(here)) return;
  const page = here;
  // The page has not moved, so landing under it must not scroll it.
  window.history.scrollRestoration = "manual";
  window.history.pushState(window.history.state, "", window.location.href);
  window.history.scrollRestoration = "auto";
  look();
  under.set(here, page);
}

function onPop(event: PopStateEvent) {
  const from = here;
  here = entry();
  if (under.get(from) !== here) return;
  // Still the same page, so the router has nothing to do. What it wrote on the
  // entry on top, such as another view of the page, belongs to this one now.
  event.stopImmediatePropagation();
  if (seen) window.history.replaceState(seen.state, "", seen.href);
  setTimeout(() => {
    window.history.scrollRestoration = "auto";
  });
  const close = open.at(-1);
  if (!close) {
    window.history.back();
    return;
  }
  close();
  // It may have asked something instead, or stood on another panel.
  setTimeout(() => {
    if (open.length > 0) cover();
  });
}

/**
 * Starts listening. It has to come before the router does the same, because
 * the browser tells whoever asked first, so `instrumentation-client.ts` calls
 * it before anything is drawn.
 */
export function watchBack() {
  look();
  window.addEventListener("popstate", onPop);
  navigation()?.addEventListener("currententrychange", (event) => {
    // `onPop` sees to Back and Forward, and has to know where they came from.
    const { navigationType } = event as Event & { navigationType?: string };
    if (navigationType !== "traverse") look();
  });
}

/** Has Back call `close` from now on. Returns what ends that. */
export function closeOnBack(close: () => void): () => void {
  // Without this, Back leaves the page, as it does everywhere else.
  if (!navigation()) return () => {};
  open.push(close);
  cover();
  return () => {
    open.splice(open.lastIndexOf(close), 1);
  };
}

const pressEscape = () =>
  document.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );

/** Inside a menu or a popover: Back closes it, the way Escape does. */
export function BackCloses() {
  useEffect(() => closeOnBack(pressEscape), []);
  return null;
}
