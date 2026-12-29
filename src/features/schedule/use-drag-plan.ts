"use client";

import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import type { CalendarPlan } from "./calendar-plan";

/** How long a finger rests on a plan before it comes along. */
const HOLD_MS = 250;
/** A finger that moves this far first is scrolling. */
const SCROLLS_PX = 10;
/** A mouse picks up at once, but not on the wobble of a click. */
const WOBBLE_PX = 5;
/** Near the edge of the page this many pixels, it scrolls along. */
const EDGE_PX = 56;
const EDGE_SPEED = 9;

/** Where a plan is being held. */
export type Held = { key: string; day: string; start: number };

/**
 * Picks a plan up and carries it to another hour or day. A finger holds it
 * for a quarter of a second first, so that a swipe still scrolls; a mouse
 * just drags. Escape puts it back.
 */
export function useDragPlan({
  scroller,
  under,
  onDrop,
}: {
  scroller: RefObject<HTMLElement | null>;
  /** The day and minute a plan lands on, held at this point of the screen. */
  under: (
    plan: CalendarPlan,
    at: { x: number; top: number },
  ) => { day: string; start: number };
  onDrop: (plan: CalendarPlan, day: string, start: number) => void;
}) {
  const [held, setHeld] = useState<Held | null>(null);
  const isHolding = useRef(false);
  const justDropped = useRef(false);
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
    box.addEventListener("touchmove", keep, { passive: false });
    return () => box.removeEventListener("touchmove", keep);
  }, [scroller]);

  const pickUp = (
    event: ReactPointerEvent<HTMLElement>,
    plan: CalendarPlan,
  ) => {
    if (!plan.moves || event.button !== 0 || !event.isPrimary) return;
    stop.current?.();
    justDropped.current = false;
    const isMouse = event.pointerType === "mouse";
    const from = { x: event.clientX, y: event.clientY };
    const grab = from.y - event.currentTarget.getBoundingClientRect().top;
    const at = { ...from };
    const listening = new AbortController();
    const { signal } = listening;
    let frame = 0;
    let there: Held | null = null;

    const update = () => {
      const { day, start } = under(plan, { x: at.x, top: at.y - grab });
      if (there?.day === day && there.start === start) return;
      there = { key: plan.key, day, start };
      setHeld(there);
    };
    const slide = () => {
      const box = scroller.current;
      if (box) {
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
    const lift = () => {
      isHolding.current = true;
      if (!isMouse) navigator.vibrate?.(12);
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
      if (isDropped && there) onDrop(plan, there.day, there.start);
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
