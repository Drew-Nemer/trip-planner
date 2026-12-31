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
/** The same on a phone. On a wide screen this one lies in the corner. */
const AT_PHONE_FOOT = '[data-foot="count"]';
/** What a page has the notice stand above, because its head is taken. */
const ROW = '[data-foot="row"]';
/** The line to add something in. At the top of a list it has to stay free. */
const LINE = "[data-type-in]";
/** A page keeps an empty edge above the menu for it, and it fills just that. */
const HEM = '[data-foot="hem"]';
/** Between the notice and the panel it stands above. */
const GAP = 10;
/** Between the notice and a line to type in, so it takes little of the list. */
const CLOSE = 6;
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
  if (inSight(AT_PHONE_FOOT).length > 0) return "head";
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

/**
 * How far down it stands at the head of a page whose line to type in would lie
 * under it, or null where that line is scrolled away or already clear of it.
 */
export function under(
  line: { top: number; bottom: number },
  { top, height }: { top: number; height: number },
): number | null {
  const isCovered = line.bottom > top && line.top < top + height;
  return isCovered ? line.bottom + CLOSE : null;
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

/**
 * How far from each edge of the screen something has to stay that opens now,
 * for the notice not to lie over it.
 */
export function freeOfNotice(gap: number) {
  const edges = { top: gap, right: gap, bottom: gap, left: gap };
  const own = document.querySelector("[data-notice]")?.getBoundingClientRect();
  if (!own) return edges;
  const isAtFoot = own.top > window.innerHeight / 2;
  return isAtFoot
    ? { ...edges, bottom: window.innerHeight - own.top + gap }
    : { ...edges, top: own.bottom + gap };
}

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
    const isHem = inSight(HEM).length > 0;
    notice.style.setProperty("--gap", isHem ? "0.25rem" : "0.625rem");
    notice.style.top = "";
    if (side === "foot" || window.matchMedia(WIDE).matches) return;
    const own = notice.getBoundingClientRect();
    const [line] = inSight(LINE);
    const top =
      front !== document.body
        ? clearOf(front.getBoundingClientRect().top, own)
        : line
          ? under(line.getBoundingClientRect(), own)
          : null;
    if (top !== null) notice.style.top = `${Math.round(top)}px`;
  };
  const watch = new ResizeObserver(settle);
  watch.observe(notice);
  watch.observe(front);
  const stop = onStage(settle);
  // A panel that slides in is only in its place at the end.
  front.addEventListener("animationend", settle);
  // The line to type in comes and goes with the page.
  const isScrolled = side === "head" && front === document.body;
  if (isScrolled) window.addEventListener("scroll", settle, { passive: true });
  window.visualViewport?.addEventListener("resize", settle);
  window.visualViewport?.addEventListener("scroll", settle);
  return () => {
    stop();
    watch.disconnect();
    front.removeEventListener("animationend", settle);
    window.removeEventListener("scroll", settle);
    window.visualViewport?.removeEventListener("resize", settle);
    window.visualViewport?.removeEventListener("scroll", settle);
  };
}

/** How many panels are open. */
export const countPanels = () => openPanels().length;
