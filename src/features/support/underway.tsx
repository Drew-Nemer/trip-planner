/**
 * What is on its way right now. Reading the page again in the middle of it
 * would throw away what has already come in, and on a weak signal the page
 * would then never open.
 */
const underway = { taps: 0, saves: 0, readings: 0, copies: 0 };

const listeners = new Set<() => void>();

const isAny = () => Object.values(underway).some((count) => count > 0);

/**
 * Counts something as on its way. Gives back what ends it. The worker, which
 * saves the other pages for no signal, stops meanwhile and gives the line back.
 * A copy counts from when it is shown until it has been brought up to date.
 */
export function begin(what: keyof typeof underway) {
  const count = (by: 1 | -1) => {
    const before = isAny();
    underway[what] += by;
    if (isAny() !== before) tellWorker({ type: "wait", waiting: !before });
    for (const notify of listeners) notify();
  };
  count(1);
  let ended = false;
  return () => {
    if (!ended) count(-1);
    ended = true;
  };
}

/** How much is saved now. What each means is in `public/offline-sw.js`. */
export type KeepWhen = "saved" | "opened" | "settled" | "leaving";

/** What the worker in `public/sw.js` listens to. */
type ForWorker =
  /** Somebody waits, so saving pages waits too. */
  | { type: "wait"; waiting: boolean }
  /** The next page is wanted from its copy, not from the app. */
  | { type: "slow" }
  /** The next page is wanted from the app, and may take a while. */
  | { type: "newest" }
  /** Save what is out of date, the open page first, then those just `left`. */
  | {
      type: "keep";
      open: string;
      left: string[];
      pages: string[];
      when: KeepWhen;
    }
  /** Throw away what is kept of one household. */
  | { type: "forget"; household: string };

/** Without a `worker` it goes to the one that answers for this page, if any. */
export function tellWorker(
  message: ForWorker,
  worker = navigator.serviceWorker?.controller,
) {
  worker?.postMessage(message);
}

/**
 * Stands in every outline of a page that is still loading, so that others
 * can tell the outline from the page.
 */
export const OutlineMark = () => <span data-outline hidden />;

/**
 * Whether an outline is on screen instead of its page. A page that was left
 * stays in the document, out of sight, and so do parts that just came in.
 */
export const isOutline = () =>
  [...document.querySelectorAll("[data-outline]")].some(
    (mark) =>
      !mark.parentElement?.closest('[hidden], [style*="display: none"]'),
  );

/**
 * Whether something that was just typed or tapped is still being sent.
 * Loading a page in full would cut it off, and nobody would hear of it.
 */
export const isSaving = () => underway.saves > 0;

// A page that broke opens again by itself, see `whole-page.ts`. It asks first.
// On the server nobody listens.
globalThis.addEventListener?.("open-again", (event) => {
  if (isSaving()) event.preventDefault();
});

/** Hears of everything that begins or ends. Gives back what stops that. */
export function followUnderway(notify: () => void) {
  listeners.add(notify);
  return () => void listeners.delete(notify);
}

/** Whether a page, a save or a new reading of the page is on its way. */
export const isUnderway = () =>
  underway.taps + underway.saves + underway.readings > 0 || isOutline();
