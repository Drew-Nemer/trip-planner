// Where the one notice stands, on every page: at the foot, just above the
// menu. While something to tap is open down there, a panel, a drawer or the
// line someone types in, it stands at the head instead. A page with a row of
// its own above the menu has it right above that row. Undo must never come up
// where the next tap goes.

export type Side = "foot" | "head";

/** From this width on a panel hangs at the side, and the foot is free. */
const WIDE = "(min-width: 64rem)";
/** What a page says is open at its foot. Pages that were left are not in sight. */
const AT_FOOT = ["shelf", "typing", "picking", "strip"]
  .map((what) => `[data-foot="${what}"]`)
  .join(",");
/** What a page has the notice stand above, because its head is taken. */
const ROW = '[data-foot="row"]';
/** Between the notice and the panel it stands above. */
const GAP = 10;
/** How far the head of the page is from the edge of the screen, less a gap. */
const HEADROOM = 64;
/** How far down a panel its buttons in the corner reach: the X, the dots. */
const CORNER = 66;
/** Less than this is a bar of the browser and no keyboard. */
const KEYBOARD = 100;

const inSight = (what: string) =>
  [...document.querySelectorAll(what)].filter(
    (one) => one.checkVisibility?.() ?? true,
  );

const openPanels = () => document.querySelectorAll<HTMLElement>("dialog[open]");

/** The panel in front, or the page when none is open. */
export const inFront = () => [...openPanels()].at(-1) ?? document.body;

/** Tells of panels that open and close, and of what opens at a page's foot. */
export function onStage(change: () => void) {
  const watch = new MutationObserver(change);
  watch.observe(document.body, {
    subtree: true,
    childList: true,
    attributeFilter: ["open", "data-foot"],
  });
  // A drawer says so on the page itself: `--tray`.
  watch.observe(document.documentElement, { attributeFilter: ["style"] });
  window.addEventListener("resize", change);
  return () => {
    watch.disconnect();
    window.removeEventListener("resize", change);
  };
}

export function sideNow(): Side {
  if (inSight(AT_FOOT).length > 0) return "head";
  if (window.matchMedia(WIDE).matches) return "foot";
  if (inFront() !== document.body) return "head";
  if (inSight(ROW).length > 0) return "foot";
  const page = getComputedStyle(document.documentElement);
  return Number.parseFloat(page.getPropertyValue("--tray")) > 0
    ? "head"
    : "foot";
}

/**
 * How far down the head of a panel lets the notice stand, or null where it is
 * out of the way already. Above the panel if there is any room there, else
 * under the buttons in its corner.
 */
export function clearOf(
  panelTop: number,
  { top, height }: { top: number; height: number },
): number | null {
  const lowest = panelTop - GAP - height;
  if (top <= lowest) return null;
  return lowest >= top - HEADROOM ? lowest : panelTop + CORNER;
}

/** What a phone's keyboard covers, and how far it pushed the page up. */
function keys() {
  const seen = window.visualViewport;
  if (!seen || seen.scale > 1.05) return { covered: 0, pushed: 0 };
  const covered = window.innerHeight - seen.height - seen.offsetTop;
  return {
    covered: covered > KEYBOARD ? covered : 0,
    pushed: Math.max(0, seen.offsetTop),
  };
}

/** How far up from the foot of the screen the highest of these parts reaches. */
export const reachOf = (tops: number[], screen: number) =>
  Math.max(0, ...tops.map((top) => screen - top));

/** Keeps the notice in sight and off the panel in front, until it is let go. */
export function keepClear(notice: HTMLElement, side: Side) {
  const front = inFront();
  let reach = 0;
  let width = window.innerWidth;
  const settle = () => {
    const { covered, pushed } = keys();
    notice.style.setProperty("--covered", `${Math.round(covered)}px`);
    notice.style.setProperty("--pushed", `${Math.round(pushed)}px`);
    const rows = inSight(ROW).map((row) => row.getBoundingClientRect().top);
    // It never comes down while it is there: when a card below it is put away,
    // Undo would land under the finger that did it.
    const least = width === window.innerWidth ? reach : 0;
    width = window.innerWidth;
    reach = Math.max(least, reachOf(rows, window.innerHeight));
    notice.style.setProperty("--row-top", `${Math.round(reach)}px`);
    notice.style.top = "";
    if (side === "foot" || front === document.body) return;
    if (window.matchMedia(WIDE).matches) return;
    const top = clearOf(
      front.getBoundingClientRect().top,
      notice.getBoundingClientRect(),
    );
    if (top !== null) notice.style.top = `${Math.round(top)}px`;
  };
  const watch = new ResizeObserver(settle);
  watch.observe(notice);
  watch.observe(front);
  const stop = onStage(settle);
  // A panel that slides in is only in its place at the end.
  front.addEventListener("animationend", settle);
  window.visualViewport?.addEventListener("resize", settle);
  window.visualViewport?.addEventListener("scroll", settle);
  return () => {
    stop();
    watch.disconnect();
    front.removeEventListener("animationend", settle);
    window.visualViewport?.removeEventListener("resize", settle);
    window.visualViewport?.removeEventListener("scroll", settle);
  };
}

/** How many panels are open. */
export const countPanels = () => openPanels().length;
