import { EDGE_GUARD } from "@/components/kit/motion/logic";

/** Which way the finger goes to bring the page beside this one. */
export type Pull = "left" | "right";

/** Before this, nobody can tell a pull from a tap or a scroll. */
const DECIDES_PX = 12;
/** Resting for longer than this on what can be held, a finger picks it up. */
const RESTS_MS = 220;
/** This much more sideways than up or down: within about 30 degrees. */
const STRAIGHT = 1.75;

/**
 * What the first movement of a finger on a page means. `picksUp` is whether it
 * has rested long enough on something that is moved by holding it.
 */
export function pullStart(
  dx: number,
  dy: number,
  picksUp: boolean,
): "wait" | "pull" | "no" {
  if (picksUp) return "no";
  if (Math.hypot(dx, dy) < DECIDES_PX) return "wait";
  return Math.abs(dx) > Math.abs(dy) * STRAIGHT ? "pull" : "no";
}

/** The most a page gives way to a pull towards a side with nothing there. */
const GIVES_PX = 44;

/**
 * How far the page goes along with the finger: all the way towards the page
 * beside it, and only a little the other way, where there is none.
 */
export function pullGoes(dx: number, width: number, way: Pull): number {
  const sign = way === "left" ? -1 : 1;
  const far = dx * sign;
  if (far >= 0) return sign * Math.min(far, width);
  return -sign * GIVES_PX * (1 - Math.exp(far / 160));
}

/** This share of the screen brings the page all the way over. */
const FAR = 0.3;
/** So does a flick: this far, at this many pixels a millisecond. */
const FLICK = { far: 64, speed: 0.6 };

/**
 * Whether letting go opens the page beside this one. `speed` is that of the
 * last moment, so a finger that has turned back has thought better of it.
 */
export function pullDone(
  dx: number,
  speed: number,
  width: number,
  way: Pull,
): boolean {
  const sign = way === "left" ? -1 : 1;
  const far = dx * sign;
  const fast = speed * sign;
  if (fast < -0.1) return false;
  return far >= width * FAR || (far >= FLICK.far && fast >= FLICK.speed);
}

const FIELDS = "input, textarea, select, [contenteditable]";
/** What a finger does something else with, by its own word or by its nature. */
const TAKEN = `[data-own-finger], header, nav, dialog, [role="dialog"], [role="menu"], [draggable="true"], ${FIELDS}`;
/** Something lies over the page: it is about that, not about the page. */
const OVER = 'dialog[open], [role="dialog"], [role="menu"]';

/**
 * Whether a finger that comes down here can pull the page. Not at the edges,
 * where the phone's own swipe back begins, not while something is open or being
 * typed, and not on anything that scrolls sideways or follows a finger itself.
 * The last says so in its `touch-action`, or else with `data-own-finger`; what
 * is moved by holding it is marked `data-hold-to-move`.
 */
function canPull(target: Element, x: number, page: HTMLElement): boolean {
  if (x < EDGE_GUARD || x > window.innerWidth - EDGE_GUARD) return false;
  if (document.activeElement?.matches(FIELDS)) return false;
  if ((window.visualViewport?.scale ?? 1) > 1.01) return false;
  if (target.closest(TAKEN)) return false;
  for (const over of document.querySelectorAll(OVER)) {
    if (over.getClientRects().length > 0) return false;
  }
  for (let on = target; on !== page; ) {
    const { touchAction, overflowX } = getComputedStyle(on);
    if (/none|pan-x|^pan-y$/.test(touchAction)) return false;
    const scrolls = overflowX === "auto" || overflowX === "scroll";
    if (scrolls && on.scrollWidth > on.clientWidth + 1) return false;
    if (!on.parentElement) return false;
    on = on.parentElement;
  }
  return true;
}

/**
 * Watches for a finger that pulls the page aside. It only looks on: once the
 * browser takes the finger for a scroll it says so, and the pull is given up.
 */
export function watchPull({
  page,
  way,
  onMove,
  onEnd,
}: {
  page: HTMLElement;
  way: Pull;
  /** How far the finger has gone sideways, in pixels. */
  onMove: (dx: number) => void;
  onEnd: (isDone: boolean) => void;
}): () => void {
  let stop: (() => void) | null = null;

  const down = (event: PointerEvent) => {
    // A second finger is a pinch.
    if (stop) return stop();
    if (event.pointerType === "mouse" || !event.isPrimary) return;
    if (!canPull(event.target as Element, event.clientX, page)) return;

    const from = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    const isOnHeld =
      (event.target as Element).closest("[data-hold-to-move]") !== null;
    let isPulling = false;
    let last = { x: from.x, at: from.at };
    let speed = 0;
    const listening = new AbortController();
    const { signal } = listening;
    const end = (isDone: boolean) => {
      listening.abort();
      stop = null;
      if (!isPulling) return;
      // The click that may follow is not a tap on what lies there.
      const noClick = (click: MouseEvent) => {
        if (!click.isTrusted) return;
        click.preventDefault();
        click.stopPropagation();
      };
      window.addEventListener("click", noClick, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", noClick, true), 300);
      onEnd(isDone);
    };
    stop = () => end(false);

    window.addEventListener(
      "pointermove",
      (moved) => {
        if (moved.pointerId !== event.pointerId) return;
        const dx = moved.clientX - from.x;
        if (!isPulling) {
          const picksUp = isOnHeld && moved.timeStamp - from.at > RESTS_MS;
          const start = pullStart(dx, moved.clientY - from.y, picksUp);
          if (start === "no") end(false);
          if (start !== "pull") return;
          isPulling = true;
        }
        const passed = moved.timeStamp - last.at;
        if (passed > 0) speed = (moved.clientX - last.x) / passed;
        last = { x: moved.clientX, at: moved.timeStamp };
        onMove(dx);
      },
      { signal, passive: true },
    );
    window.addEventListener(
      "pointerup",
      (up) => {
        if (up.pointerId !== event.pointerId) return;
        // Held still at the end, it has no speed left.
        const now = up.timeStamp - last.at > 80 ? 0 : speed;
        end(pullDone(up.clientX - from.x, now, window.innerWidth, way));
      },
      { signal },
    );
    window.addEventListener("pointercancel", () => end(false), { signal });
    window.addEventListener("blur", () => end(false), { signal });
  };

  page.addEventListener("pointerdown", down, { passive: true });
  return () => {
    stop?.();
    page.removeEventListener("pointerdown", down);
  };
}
