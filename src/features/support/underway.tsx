/**
 * What is on its way right now. Reading the page again in the middle of it
 * would throw away what has already come in, and on a weak signal the page
 * would then never open.
 */
const underway = { taps: 0, saves: 0 };

/** Counts something as on its way. Gives back what ends it. */
export function begin(what: keyof typeof underway) {
  underway[what] += 1;
  let ended = false;
  return () => {
    if (!ended) underway[what] -= 1;
    ended = true;
  };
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

/** Whether a page or a save is on its way. */
export const isUnderway = () =>
  underway.taps > 0 || underway.saves > 0 || isOutline();
