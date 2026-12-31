"use client";

import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { glide } from "@/components/kit/motion/flights";
import { trail } from "@/components/kit/motion/held";
import { skipClick } from "@/components/kit/motion/page-swipe";
import { dayAtRest, wayOf } from "./sliding";

/** The days have come to rest when they have not moved for this long. */
const RESTS_MS = 150;
/** A day is in its place when it is this near to it, in pixels. */
const NEAR_PX = 1.5;
/** Where the styles leave coming to rest to this file. */
const FINGERS = "(pointer: coarse)";

const widthIn = (box: HTMLElement) =>
  box.querySelector("[data-column]")?.getBoundingClientRect().width ?? 0;

/**
 * Slides the days sideways with a finger, and lets them come to rest with a
 * whole day at the left. The browser only moves the hours up and down
 * (`touch-action` in the styles). Left to do both, with `scroll-snap-type`, it
 * takes a flick up that leans a pixel to the side for a swipe, and an iPhone
 * then goes a whole day over. A mouse or trackpad still has that snapping.
 */
export function useSlideDays({
  scroller,
  slides,
  first,
  last,
  width,
}: {
  scroller: RefObject<HTMLElement | null>;
  /** Whether there are more days than fit. */
  slides: boolean;
  /** The day at the left when it opens, counted from 0. */
  first: number;
  /** The last one that can be at the left. */
  last: number;
  /** Of one day. When it changes, all of them have to be put right again. */
  width: number;
}) {
  const at = useRef(first);

  // A phone that is turned makes the days wider: the same one stays.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the new width is what says so
  useLayoutEffect(() => {
    const box = scroller.current;
    if (box && slides) box.scrollLeft = at.current * widthIn(box);
  }, [scroller, slides, width]);

  useEffect(() => {
    const box = scroller.current;
    if (!box || !slides) return;
    let isDown = false;
    let isSliding = false;
    let resting: ReturnType<typeof setTimeout>;
    let letGo: (() => void) | undefined;

    const dayAt = (speed: number) =>
      dayAtRest({ left: box.scrollLeft, speed, width: widthIn(box), last });
    const goTo = (day: number) => {
      at.current = day;
      const left = day * widthIn(box);
      if (Math.abs(box.scrollLeft - left) < NEAR_PX) {
        delete box.dataset.sliding;
        return;
      }
      box.scrollTo({ left, behavior: glide() });
    };
    // Also after something else has moved them: a plan that was carried to the
    // edge and let go, or a glide that a finger has stopped.
    const settle = () => {
      if (isDown || box.dataset.held !== undefined) return;
      const day = dayAt(0);
      at.current = day;
      const isOurs = box.dataset.sliding !== undefined;
      if (isOurs || matchMedia(FINGERS).matches) goTo(day);
    };
    const later = () => {
      clearTimeout(resting);
      resting = setTimeout(settle, RESTS_MS);
    };

    const down = (event: PointerEvent) => {
      // A second finger is a pinch.
      if (letGo) return letGo();
      if (event.pointerType !== "touch" || !event.isPrimary) return;
      isDown = true;
      const from = { x: event.clientX, y: event.clientY };
      /** Where the days and the finger were when they began to slide. */
      const start = { left: 0, x: 0 };
      const steps = trail();
      steps.add(from.x, event.timeStamp);
      const listening = new AbortController();
      const { signal } = listening;

      const end = (speed: number) => {
        listening.abort();
        letGo = undefined;
        isDown = false;
        if (!isSliding) return later();
        isSliding = false;
        skipClick();
        goTo(dayAt(-speed));
      };
      letGo = () => end(0);

      window.addEventListener(
        "pointermove",
        (moved) => {
          if (moved.pointerId !== event.pointerId) return;
          if (!isSliding) {
            const way = wayOf(moved.clientX - from.x, moved.clientY - from.y);
            if (way === "wait") return;
            const isHeld = box.dataset.held !== undefined;
            if (way === "hours" || isHeld) return end(0);
            isSliding = true;
            box.dataset.sliding = "";
            start.left = box.scrollLeft;
            start.x = moved.clientX;
          }
          steps.add(moved.clientX, moved.timeStamp);
          box.scrollLeft = start.left + start.x - moved.clientX;
        },
        { signal },
      );
      window.addEventListener(
        "pointerup",
        (up) => {
          if (up.pointerId !== event.pointerId) return;
          end(steps.speed(up.clientX, up.timeStamp));
        },
        { signal },
      );
      window.addEventListener("pointercancel", () => end(0), { signal });
      window.addEventListener("blur", () => end(0), { signal });
    };

    // Once the days slide, the hours stand still. It has to listen before a
    // finger comes down, or the browser no longer asks.
    const keep = (event: TouchEvent) => {
      if (isSliding && event.cancelable) event.preventDefault();
    };

    box.addEventListener("pointerdown", down);
    box.addEventListener("touchmove", keep, { passive: false });
    box.addEventListener("scroll", later, { passive: true });
    window.addEventListener("pointerup", later);
    return () => {
      letGo?.();
      clearTimeout(resting);
      box.removeEventListener("pointerdown", down);
      box.removeEventListener("touchmove", keep);
      box.removeEventListener("scroll", later);
      window.removeEventListener("pointerup", later);
    };
  }, [scroller, slides, last]);
}
