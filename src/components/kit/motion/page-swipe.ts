"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { isCalm } from "./flights";
import {
  EDGE_GUARD,
  HOLD_MS,
  pageGoes,
  pageSwipeDone,
  pageSwipeStart,
} from "./logic";

/** How long both take to come to rest once the finger lets go. */
const RESTS_MS = 240;
/** A finger's speed is that of its last moment, not of one jump of it. */
const MOMENT_MS = 80;

const FIELDS = "input, textarea, select, [contenteditable]";
/** What a finger does something else with, by its nature or by its own word. */
const TAKEN = `[data-own-finger], header[data-wide], nav, dialog, [role="dialog"], [role="menu"], [draggable="true"], ${FIELDS}`;
/** Something lies over the page: a finger is about that, not about the page. */
const OVER = 'dialog[open], [role="dialog"], [role="menu"]';

/**
 * Whether a finger that comes down here can swipe the page. Not at the edges,
 * where the phone's own swipe back begins, not while something is open or
 * being typed, and not on anything that follows a finger sideways itself: a
 * rail, a row that swipes, a map. Those are known by what they scroll and by
 * their `touch-action`. What is moved by holding it may still be swiped
 * across.
 */
function canSwipe(target: Element, x: number, page: HTMLElement): boolean {
  if (x < EDGE_GUARD || x > window.innerWidth - EDGE_GUARD) return false;
  if (document.activeElement?.matches(FIELDS)) return false;
  if ((window.visualViewport?.scale ?? 1) > 1.01) return false;
  if (target.closest(TAKEN)) return false;
  for (const over of document.querySelectorAll(OVER)) {
    if (over.getClientRects().length > 0) return false;
  }
  for (let on = target; on !== page; ) {
    const { touchAction, overflowX } = getComputedStyle(on);
    if (/none|pan-x/.test(touchAction)) return false;
    if (touchAction === "pan-y" && !on.hasAttribute("data-hold-to-move")) {
      return false;
    }
    const scrolls = overflowX === "auto" || overflowX === "scroll";
    if (scrolls && on.scrollWidth > on.clientWidth + 1) return false;
    if (!on.parentElement) return false;
    on = on.parentElement;
  }
  return true;
}

const isOnScreen = ({ top, bottom }: { top: number; bottom: number }) =>
  bottom > 0 && top < window.innerHeight;

/** How far the page has to scroll to have this section at its top. */
function wayTo(section: HTMLElement): number {
  const { scrollHeight, clientHeight } = document.documentElement;
  const margin = Number.parseFloat(getComputedStyle(section).scrollMarginTop);
  const top = window.scrollY + section.getBoundingClientRect().top - margin;
  const lowest = scrollHeight - clientHeight;
  return Math.max(0, Math.min(top, lowest)) - window.scrollY;
}

/**
 * A picture of the screen as it is once `section` is at its top. It stands
 * still where it belongs, under the bars, and is for the eye only.
 */
function pictureAt(section: HTMLElement, sections: HTMLElement[]) {
  const way = wayTo(section);
  const picture = document.createElement("div");
  picture.inert = true;
  picture.ariaHidden = "true";
  picture.style.cssText =
    "position:fixed;inset:0;z-index:0;overflow:hidden;pointer-events:none";
  for (const each of sections) {
    const { top, bottom, left, width, height } = each.getBoundingClientRect();
    if (!isOnScreen({ top: top - way, bottom: bottom - way })) continue;
    const copy = each.cloneNode(true) as HTMLElement;
    // Its links and its own drawings need no names here, and a name that is
    // looked up has to find the real one. What a drawing refers to stays.
    copy.removeAttribute("id");
    for (const named of copy.querySelectorAll("[id]:not(svg *)")) {
      named.removeAttribute("id");
    }
    for (const image of copy.querySelectorAll("img")) image.loading = "eager";
    copy.style.cssText += `;position:absolute;margin:0;top:${top - way}px;left:${left}px;width:${width}px;height:${height}px`;
    picture.append(copy);
  }
  return picture;
}

/** The click that may follow a swipe is no tap on what lies there. */
function skipClick() {
  const skip = (click: MouseEvent) => {
    if (!click.isTrusted) return;
    click.preventDefault();
    click.stopPropagation();
  };
  window.addEventListener("click", skip, { capture: true, once: true });
  setTimeout(() => window.removeEventListener("click", skip, true), 300);
}

/**
 * Takes hold of something to move it sideways from where it stands, `base`.
 * Not by its `style`: the stylesheet has rules that ask after that, so the
 * browser would look through the whole page again at every step.
 */
function hold(part: HTMLElement, base = 0) {
  const width = window.innerWidth;
  const between = (from: number, to: number) => ({
    transform: [from, to].map((dx) => `translate3d(${base + dx}px, 0, 0)`),
  });
  let move = part.animate(between(-width, width), {
    duration: 2 * width,
    fill: "both",
  });
  move.pause();
  return {
    to(dx: number) {
      move.currentTime = dx + width;
    },
    rest(from: number, to: number) {
      const held = move;
      move = part.animate(between(from, to), {
        duration: RESTS_MS,
        easing: "cubic-bezier(0.2, 0.8, 0.25, 1)",
        fill: "both",
      });
      held.cancel();
    },
    letGo: () => move.cancel(),
  };
}

/** The sections on the screen in the hand, with the next ones beside them. */
function takeHold(page: HTMLElement, sections: HTMLElement[]) {
  const leaving = sections
    .filter((each) => isOnScreen(each.getBoundingClientRect()))
    .map((each) => hold(each));
  let coming: {
    side: number;
    picture: HTMLElement;
    held: ReturnType<typeof hold>;
  } | null = null;
  const all = () => (coming ? [...leaving, coming.held] : leaving);
  return {
    /** Puts all of it `dx` to the side, and `next` in the room that makes. */
    to(dx: number, next: HTMLElement | undefined) {
      const side = -Math.sign(dx);
      if (side !== 0 && coming?.side !== side) {
        coming?.picture.remove();
        coming = null;
        if (next) {
          const picture = pictureAt(next, sections);
          page.append(picture);
          const held = hold(picture, side * window.innerWidth);
          coming = { side, picture, held };
        }
      }
      for (const each of all()) each.to(dx);
    },
    /** Lets it glide from `from` to `to`. */
    rest(from: number, to: number) {
      for (const each of all()) each.rest(from, to);
    },
    /** Lets go of it all. By now the page stands where it went. */
    letGo() {
      for (const each of leaving) each.letGo();
      const picture = coming?.picture;
      // The real one lies under it now. It goes once that has been drawn.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => picture?.remove()),
      );
    },
  };
}
type Held = ReturnType<typeof takeHold>;

type Sections = {
  all: () => HTMLElement[];
  /** The one being read. The page itself says so a moment after landing. */
  at: number;
};

/** Watches a page for swipes until it is told to stop. */
function watchPage(
  page: HTMLElement,
  latest: { readonly current: Sections },
): () => void {
  /** Gives up the finger that is down now. */
  let letGo: (() => void) | null = null;
  /** Ends the movement that is still going on, where it was going. */
  let land: (() => void) | null = null;

  /** The section at the side that a finger going `dx` pulls in. */
  const beside = (dx: number): HTMLElement | undefined => {
    const { all, at } = latest.current;
    return dx === 0 ? undefined : all()[dx < 0 ? at + 1 : at - 1];
  };
  const goTo = (next: HTMLElement) => {
    latest.current.at = latest.current.all().indexOf(next);
    next.scrollIntoView({ behavior: "instant" });
  };

  const rest = (held: Held, dx: number, next?: HTMLElement) => {
    held.rest(dx, next ? Math.sign(dx) * window.innerWidth : 0);
    const end = () => {
      if (land !== end) return;
      land = null;
      if (next) goTo(next);
      held.letGo();
    };
    land = end;
    // By the clock, since a page out of sight stops counting frames.
    setTimeout(end, RESTS_MS);
  };

  const down = (event: PointerEvent) => {
    // A second finger is a pinch.
    if (letGo) return letGo();
    if (event.pointerType === "mouse" || !event.isPrimary) return;
    const target = event.target as Element;
    if (!canSwipe(target, event.clientX, page)) return;
    const from = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    const canBeHeld = target.closest("[data-hold-to-move]") !== null;
    /** Null while nobody knows yet, or with reduced motion. */
    let held: Held | null = null;
    let isSwiping = false;
    /** Where the finger was in the last moment, oldest first. */
    let trail = [{ x: from.x, at: from.at }];
    let gone = 0;
    /** The furthest it has been to the side it is on now. */
    let most = 0;
    const listening = new AbortController();
    const { signal } = listening;

    const end = (isDone: boolean) => {
      listening.abort();
      letGo = null;
      if (!isSwiping) return;
      skipClick();
      const next = isDone ? beside(gone) : undefined;
      if (held) rest(held, gone, next);
      else if (next) goTo(next);
    };
    letGo = () => end(false);

    window.addEventListener(
      "pointermove",
      (moved) => {
        if (moved.pointerId !== event.pointerId) return;
        const dx = moved.clientX - from.x;
        if (!isSwiping) {
          const isHeld = canBeHeld && moved.timeStamp - from.at > HOLD_MS;
          const start = pageSwipeStart(dx, moved.clientY - from.y, isHeld);
          if (start === "scroll") end(false);
          if (start !== "swipe") return;
          isSwiping = true;
          // The last one may still be coming in.
          land?.();
          if (!isCalm()) held = takeHold(page, latest.current.all());
        }
        const now = { x: moved.clientX, at: moved.timeStamp };
        trail = [...trail.filter(({ at }) => now.at - at < MOMENT_MS), now];
        if (dx * most <= 0 || Math.abs(dx) > Math.abs(most)) most = dx;
        const next = beside(dx);
        gone = pageGoes(dx, window.innerWidth, next !== undefined);
        held?.to(gone, next);
      },
      { signal, passive: true },
    );
    window.addEventListener(
      "pointerup",
      (up) => {
        if (up.pointerId !== event.pointerId) return;
        // Held still at the end, it has no speed left.
        const start = trail.find(({ at }) => up.timeStamp - at < MOMENT_MS);
        const speed = start
          ? (up.clientX - start.x) / Math.max(up.timeStamp - start.at, 1)
          : 0;
        const dx = up.clientX - from.x;
        end(pageSwipeDone({ dx, most, speed }, window.innerWidth));
      },
      { signal },
    );
    window.addEventListener("pointercancel", () => end(false), { signal });
    window.addEventListener("blur", () => end(false), { signal });
  };

  page.addEventListener("pointerdown", down, { passive: true });
  return () => {
    letGo?.();
    land?.();
    page.removeEventListener("pointerdown", down);
  };
}

/**
 * A sideways swipe on a list of long sections, such as the days of a trip: it
 * does what the two arrows at the top do. The section goes along with the
 * finger and the one before or after it comes in beside it, as if they lay
 * side by side. Not far enough, it goes back; with nothing at that side, it
 * gives a little. With reduced motion the next one is simply there.
 *
 * For sections below each other. Those that lie side by side need none of
 * this: that scrolls sideways by itself. What holds the sections needs
 * `touch-action: pan-y pinch-zoom` and `overflow-x: clip`. The arrows stay,
 * for a tap and for the keyboard.
 */
export function useSwipeSections(
  /** The sections, in order. Asked for whenever a finger comes down. */
  sections: () => HTMLElement[],
  /** Which of them is being read, as the arrows count it. */
  at: number,
) {
  const latest = useRef<Sections>({ all: sections, at });
  useLayoutEffect(() => {
    latest.current = { all: sections, at };
  });
  useEffect(() => {
    const page = latest.current.all()[0]?.parentElement;
    return page ? watchPage(page, latest) : undefined;
  }, []);
}
