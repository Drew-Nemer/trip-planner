"use client";

import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import type { CalendarPlan } from "./calendar-plan";
import { carriedTo, type Landing } from "./moving";

/** How long a finger rests on a plan before it comes along: many tap slowly. */
const HOLD_MS = 450;
/** A finger that moves this far first is scrolling. */
const SCROLLS_PX = 10;
/** A mouse picks up at once, but not on the wobble of a click. */
const WOBBLE_PX = 5;
/** A finger that holds a plan has to go this far to carry it off. */
const CARRIES_PX = 12;
/** Near the edge of the page this many pixels, it scrolls along. */
const EDGE_PX = 56;
const EDGE_SPEED = 9;

/** The plan being held, and where. Null while it is where it was. */
export type Held = { key: string; to: Landing | null };

/**
 * Picks a plan up and carries it to another hour or day. A finger holds it
 * for a moment first, so that a swipe still scrolls; a mouse just drags.
 * Escape puts it back, and so does letting go where it was. A finger that held
 * it and went nowhere was only slow: that opens the plan, like any tap.
 */
export function useDragPlan({
  scroller,
  under,
  onDrop,
}: {
  scroller: RefObject<HTMLElement | null>;
  /** Where a plan lands, held at this point of the screen. */
  under: (plan: CalendarPlan, at: { x: number; top: number }) => Landing;
  onDrop: (plan: CalendarPlan, to: Landing) => void;
}) {
  const [held, setHeld] = useState<Held | null>(null);
  const isHolding = useRef(false);
  const justDropped = useRef(false);
  /** This touch has held a plan, so the browser makes no tap of it. */
  const hasHeld = useRef(false);
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);

  // It has to listen before a finger comes down: later on the browser has
  // already decided that this finger scrolls.
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const keep = (event: TouchEvent) => {
      if (isHolding.current && event.cancelable) event.preventDefault();
    };
    const letGo = (event: TouchEvent) => {
      if (hasHeld.current && event.cancelable) event.preventDefault();
      hasHeld.current = false;
    };
    box.addEventListener("touchmove", keep, { passive: false });
    box.addEventListener("touchend", letGo, { passive: false });
    return () => {
      box.removeEventListener("touchmove", keep);
      box.removeEventListener("touchend", letGo);
    };
  }, [scroller]);

  const pickUp = (
    event: ReactPointerEvent<HTMLElement>,
    plan: CalendarPlan,
  ) => {
    if (!plan.moves || event.button !== 0 || !event.isPrimary) return;
    stop.current?.();
    justDropped.current = false;
    hasHeld.current = false;
    const isMouse = event.pointerType === "mouse";
    const from = { x: event.clientX, y: event.clientY };
    const grab = from.y - event.currentTarget.getBoundingClientRect().top;
    const at = { ...from };
    const { target } = event;
    const listening = new AbortController();
    const { signal } = listening;
    let frame = 0;
    let there: Landing | null = null;
    /** Whether it has been carried off at all, and from which point. */
    let isCarried = false;
    let lifted = from;
    const slack = isMouse ? WOBBLE_PX : CARRIES_PX;

    /** Where the finger is on the calendar, however far that has scrolled. */
    const onPage = () => ({
      x: at.x + (scroller.current?.scrollLeft ?? 0),
      y: at.y + (scroller.current?.scrollTop ?? 0),
    });
    const update = () => {
      const now = onPage();
      const by = { x: now.x - lifted.x, y: now.y - lifted.y };
      if (Math.hypot(by.x, by.y) >= slack) isCarried = true;
      const below = under(plan, { x: at.x, top: at.y - grab });
      const next = carriedTo(below, plan.day, by, slack);
      if (there?.day === next?.day && there?.start === next?.start) return;
      there = next;
      setHeld({ key: plan.key, to: there });
    };
    const slide = () => {
      const box = scroller.current;
      // One picked up near the edge stays there until it is carried.
      if (box && isCarried) {
        const { left, right, top, bottom } = box.getBoundingClientRect();
        const push = (now: number, start: number, end: number) =>
          now < start + EDGE_PX
            ? -EDGE_SPEED
            : now > end - EDGE_PX
              ? EDGE_SPEED
              : 0;
        const { scrollLeft, scrollTop } = box;
        const head = Number.parseFloat(getComputedStyle(box).scrollPaddingTop);
        box.scrollBy(
          push(at.x, left, right),
          push(at.y, top + (head || 0), bottom),
        );
        if (box.scrollLeft !== scrollLeft || box.scrollTop !== scrollTop) {
          update();
        }
      }
      frame = requestAnimationFrame(slide);
    };
    lifted = onPage();
    const lift = () => {
      // A finger may have drifted a little until now. A mouse started here.
      if (!isMouse) lifted = onPage();
      isHolding.current = true;
      hasHeld.current = !isMouse;
      if (!isMouse) navigator.vibrate?.(12);
      setHeld({ key: plan.key, to: null });
      update();
      frame = requestAnimationFrame(slide);
    };
    const timer = isMouse ? undefined : setTimeout(lift, HOLD_MS);
    const end = (isDropped: boolean) => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      listening.abort();
      stop.current = undefined;
      if (!isHolding.current) return;
      isHolding.current = false;
      justDropped.current = true;
      // The tap a drop ends with comes right after it.
      setTimeout(() => {
        justDropped.current = false;
      }, 50);
      setHeld(null);
      if (!isDropped) return;
      if (there) onDrop(plan, there);
      else if (!isMouse && !isCarried && target instanceof Element) {
        justDropped.current = false;
        target.closest<HTMLElement>("button, a")?.click();
      }
    };
    stop.current = () => end(false);

    window.addEventListener(
      "pointermove",
      (moved) => {
        if (moved.pointerId !== event.pointerId) return;
        at.x = moved.clientX;
        at.y = moved.clientY;
        const far = Math.hypot(at.x - from.x, at.y - from.y);
        if (isHolding.current) update();
        else if (isMouse && far > WOBBLE_PX) lift();
        else if (!isMouse && far > SCROLLS_PX) end(false);
      },
      { signal },
    );
    window.addEventListener("pointerup", () => end(true), { signal });
    window.addEventListener("pointercancel", () => end(false), { signal });
    window.addEventListener("blur", () => end(false), { signal });
    window.addEventListener(
      "keydown",
      (key) => {
        if (key.key !== "Escape" || !isHolding.current) return;
        key.preventDefault();
        end(false);
      },
      { signal, capture: true },
    );
    // Holding a finger down would also open the browser's own menu.
    window.addEventListener(
      "contextmenu",
      (menu) => !isMouse && menu.preventDefault(),
      { signal },
    );
  };

  /** For the plans' `onClickCapture`: letting go of one does not open it. */
  const onClickCapture = (event: {
    stopPropagation(): void;
    preventDefault(): void;
  }) => {
    if (!justDropped.current) return;
    justDropped.current = false;
    event.stopPropagation();
    event.preventDefault();
  };
  return { held, pickUp, onClickCapture };
}
