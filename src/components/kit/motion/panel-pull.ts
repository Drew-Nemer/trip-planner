"use client";

import { isCalm } from "./flights";
import { hold, RESTS_MS, trail } from "./held";
import { isSlip, pullDone, pullStart, SLIPS } from "./pull-logic";
import { tapOn } from "./tap-on";

/**
 * How long a panel stays away while it saves what was typed in it. One that
 * is still open by then comes back, with the words still in it.
 */
const ANSWERS_MS = 600;

/** From here on a panel stands at the side of a computer, over nothing. */
const AT_THE_SIDE = "(width >= 64rem)";
/** What a finger does something else with, by its nature or by its own word. */
const TAKEN = `[data-own-finger], [draggable="true"], [role="slider"], [type="range"], [contenteditable]`;
/** A menu that is open in the panel: a finger is about that. */
const MENU = '[role="menu"], [data-radix-popper-content-wrapper]';

type Way = {
  /** What has to be at its top for a finger going down to pull the panel. */
  scrollers: Element[];
  /** It starts on something that goes sideways. */
  isOnRail: boolean;
};

/**
 * Whether a finger that comes down here can pull the panel. Not on what
 * follows a finger up and down itself: a map, a wheel with hours, a thing to
 * carry. Those are known by their `touch-action` and by snapping into place.
 * Nor on words that are being typed, where it moves the cursor.
 */
function wayDown(target: Element, panel: HTMLElement): Way | null {
  if (window.matchMedia(AT_THE_SIDE).matches) return null;
  if ((window.visualViewport?.scale ?? 1) > 1.01) return null;
  // On the panel itself is beside what it shows.
  if (target === panel || target.closest("dialog") !== panel) return null;
  const isTyped =
    target === document.activeElement &&
    (target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement) &&
    target.value !== "";
  if (isTyped) return null;
  if (target.closest(TAKEN) || panel.querySelector(MENU)) return null;
  // Words that are marked have handles to pull.
  const marked = document.getSelection();
  if (marked && !marked.isCollapsed && panel.contains(marked.anchorNode)) {
    return null;
  }
  const way: Way = { scrollers: [], isOnRail: false };
  for (let on: Element | null = target; on; on = on.parentElement) {
    const { touchAction, overflowX, overflowY, scrollSnapType } =
      getComputedStyle(on);
    if (!/auto|manipulation|pan-y/.test(touchAction)) return null;
    const canScroll = (overflow: string) => /auto|scroll/.test(overflow);
    if (canScroll(overflowY) && on.scrollHeight > on.clientHeight + 1) {
      if (/^(y|both|block)/.test(scrollSnapType)) return null;
      way.scrollers.push(on);
    }
    if (touchAction.startsWith("pan-y")) way.isOnRail = true;
    if (canScroll(overflowX) && on.scrollWidth > on.clientWidth + 1) {
      way.isOnRail = true;
    }
    if (on === panel) break;
  }
  return way;
}

/** The panel in the hand, and the shade behind it, which lifts as it goes. */
function takeHold(panel: HTMLElement) {
  const { top } = panel.getBoundingClientRect();
  /** From here down nothing of it can be seen. */
  const away = Math.max(window.innerHeight - top, 1);
  const ends = [0, away] as const;
  const lies = (gone: number) => ({
    transform: `translate3d(0, ${gone}px, 0)`,
  });
  const shades = (gone: number) => ({ opacity: 1 - gone / away });
  const held = [
    hold(panel, lies, ends),
    hold(panel, shades, ends, { pseudoElement: "::backdrop" }),
  ];
  return {
    away,
    to(gone: number) {
      for (const each of held) each.to(gone);
    },
    rest(from: number, to: number) {
      for (const each of held) each.rest(from, to);
    },
    letGo() {
      for (const each of held) each.letGo();
    },
  };
}

type Held = ReturnType<typeof takeHold>;

/** The finger that is down, from the moment it came. */
type Finger = Way & {
  x: number;
  y: number;
  at: number;
  steps: ReturnType<typeof trail>;
  /** The furthest down it has been. */
  most: number;
  /** Where the panel began to follow it. Null while nobody knows yet. */
  follows: number | null;
  /** How far the panel has gone with it. */
  gone: number;
};

/**
 * Lets a finger pull an open panel down to close it, as people know it from
 * their phone. The panel goes along; far enough or with a flick it goes, and
 * otherwise it comes back. Inside a list that is scrolled, a finger going
 * down scrolls back up first, as ever.
 *
 * `close` is asked at the end, like the X. If the panel is still open after
 * that, because it asks something or couldn't save, it comes back. `closed`
 * hears of it once the pull has closed it. Returns what ends the watching.
 * `useModal` has all of this for every panel.
 */
export function watchPull(
  panel: HTMLDialogElement,
  close: () => void,
  closed: () => void,
): () => void {
  const watching = new AbortController();
  const { signal } = watching;
  let finger: Finger | null = null;
  /** Null with reduced motion as well: then it closes without following. */
  let held: Held | null = null;
  /** On its way down or back up by itself. */
  let isResting = false;

  const wait = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));

  const letGo = () => {
    held?.letGo();
    held = null;
    isResting = false;
  };

  /** Down and closed. False if the panel is still open after that. */
  async function goAway(moving: Held | null, gone: number): Promise<boolean> {
    if (moving) {
      moving.rest(gone, moving.away);
      await wait(RESTS_MS);
      if (signal.aborted) return true;
    }
    close();
    // Saving takes a moment. A question it asks instead is there at once.
    const until = performance.now() + ANSWERS_MS;
    while (panel.open && performance.now() < until) {
      if (panel.querySelector('[role="alertdialog"]')) break;
      await wait(30);
    }
    if (panel.open) return false;
    closed();
    return true;
  }

  async function rest(gone: number, isDone: boolean) {
    isResting = true;
    const moving = held;
    if (!isDone || !(await goAway(moving, gone))) {
      moving?.rest(isDone ? moving.away : gone, 0);
      if (moving) await wait(RESTS_MS);
    }
    // By then it may have been closed, opened again and taken in hand anew.
    if (moving === held) letGo();
  }

  const end = (event: TouchEvent) => {
    if (!finger) return;
    const { x, y, at, follows, gone, most, steps } = finger;
    finger = null;
    if (follows === null) return;
    const touch = event.changedTouches[0];
    const { clientX, clientY } = touch;
    const speed = steps.speed(clientY, event.timeStamp);
    const isLifted = event.type === "touchend" && event.touches.length === 0;
    const isTap = isSlip({ dx: clientX - x, most, ms: event.timeStamp - at });
    if (isLifted && isTap && event.cancelable) {
      // Safari has given the tap up, because the panel took the finger.
      event.preventDefault();
      letGo();
      tapOn(event.target as Element, touch);
      return;
    }
    const isFar = pullDone(
      { dy: clientY - y, most, speed },
      panel.offsetHeight,
    );
    void rest(gone, isLifted && isFar);
  };

  const start = (event: TouchEvent) => {
    // A second finger is a pinch.
    if (event.touches.length > 1) return end(event);
    if (isResting) return;
    // Nobody may have heard of the end of the last one.
    letGo();
    const target = event.target as Element;
    const { clientX: x, clientY: y } = event.touches[0];
    const way = wayDown(target, panel);
    finger = way && {
      ...way,
      ...{ x, y, at: event.timeStamp },
      ...{ steps: trail(), most: 0, follows: null, gone: 0 },
    };
    if (!finger) return;
    finger.steps.add(y, event.timeStamp);
    // On the thing itself: if it is drawn anew meanwhile, the panel no longer
    // hears of its finger.
    const once = { once: true, signal };
    target.addEventListener("touchend", end as EventListener, once);
    target.addEventListener("touchcancel", end as EventListener, once);
  };

  const move = (event: TouchEvent) => {
    if (!finger) return;
    const { clientX, clientY } = event.touches[0];
    const dy = clientY - finger.y;
    if (finger.follows === null) {
      const does = pullStart(clientX - finger.x, dy, finger.isOnRail);
      if (does === "wait") return;
      if (does === "no" || finger.scrollers.some((on) => on.scrollTop > 0)) {
        finger = null;
        return;
      }
      finger.follows = Math.max(clientY, finger.y + SLIPS);
      if (!isCalm()) held = takeHold(panel);
    }
    // Or the browser would scroll the panel, or the page behind it.
    if (event.cancelable) event.preventDefault();
    finger.steps.add(clientY, event.timeStamp);
    finger.most = Math.max(finger.most, dy);
    const { follows } = finger;
    finger.gone = Math.max(0, Math.min(clientY - follows, held?.away ?? 0));
    held?.to(finger.gone);
  };

  panel.addEventListener("touchstart", start, { signal, passive: true });
  // Known from the start as one that may keep the browser from scrolling:
  // Safari doesn't take that from one that is added later.
  panel.addEventListener("touchmove", move, { signal, passive: false });
  return () => {
    watching.abort();
    letGo();
  };
}
