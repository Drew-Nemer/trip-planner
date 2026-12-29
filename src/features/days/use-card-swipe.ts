"use client";

import {
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useRef,
} from "react";
import { EDGE_GUARD, swipeStart } from "@/components/kit/motion/logic";

export type Way = "right" | "left";

/** Past this share of its width a card counts as swiped. */
const FAR = 0.4;
/** So does a quick flick: this far, this many pixels a millisecond. */
const FLICK = { far: 40, speed: 0.5 };
/** From here on a card shows in full what letting go will do. */
const TOLD = 0.2;
/** Degrees it leans over for each pixel. */
const LEAN = 0.018;

export function cardSwiped(dx: number, width: number, milliseconds: number) {
  const far = Math.abs(dx);
  return (
    far >= width * FAR ||
    (far >= FLICK.far && far / Math.max(milliseconds, 1) > FLICK.speed)
  );
}

/**
 * A card that goes along with a finger, sideways. It is moved here and not by
 * React, so it stays right under the finger. A mouse and the keyboard use the
 * buttons on the card, which do the same.
 */
export function useCardSwipe({
  card,
  right,
  onSwipe,
}: {
  card: RefObject<HTMLElement | null>;
  /** Whether it can go to the right as well. */
  right: boolean;
  /** Told where the card was when it was let go. */
  onSwipe: (way: Way, dx: number) => void;
}) {
  const held = useRef<{
    pointer: number;
    x: number;
    y: number;
    since: number;
    dx: number;
    sliding: boolean;
  } | null>(null);
  const skipClick = useRef(false);

  function put(dx: number) {
    const face = card.current;
    if (!face) return;
    const told = Math.min(1, Math.abs(dx) / (face.offsetWidth * TOLD));
    face.style.setProperty("--dx", `${dx.toFixed(1)}px`);
    face.style.setProperty("--lean", `${(dx * LEAN).toFixed(2)}deg`);
    face.style.setProperty("--told", told.toFixed(2));
    face.dataset.way = dx > 0 ? "right" : "left";
  }

  function settle() {
    held.current = null;
    const face = card.current;
    if (!face) return;
    delete face.dataset.sliding;
    face.style.removeProperty("--dx");
    face.style.removeProperty("--lean");
    face.style.removeProperty("--told");
  }

  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.pointerType === "mouse" || !event.isPrimary) return;
      // The phone's own swipe back begins at the edge.
      if (
        event.clientX < EDGE_GUARD ||
        event.clientX > window.innerWidth - EDGE_GUARD
      ) {
        return;
      }
      if ((event.target as HTMLElement).closest("input")) return;
      held.current = {
        pointer: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        since: event.timeStamp,
        dx: 0,
        sliding: false,
      };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const now = held.current;
      if (!now || now.pointer !== event.pointerId) return;
      const dx = event.clientX - now.x;
      if (!now.sliding) {
        const start = swipeStart(dx, event.clientY - now.y, {
          right: true,
          left: true,
        });
        if (start === "scroll") settle();
        if (start !== "swipe") return;
        now.sliding = true;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // The finger has already gone; the release will tidy up.
        }
        if (card.current) card.current.dataset.sliding = "";
      }
      // A way that does nothing barely gives.
      now.dx = dx > 0 && !right ? dx * 0.12 : dx;
      put(now.dx);
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const now = held.current;
      if (!now?.sliding) return settle();
      const width = card.current?.offsetWidth ?? 1;
      const { dx } = now;
      // The click that follows a swipe is not a tap on a button.
      skipClick.current = true;
      window.setTimeout(() => {
        skipClick.current = false;
      }, 400);
      settle();
      if (dx > 0 && !right) return;
      if (cardSwiped(dx, width, event.timeStamp - now.since)) {
        onSwipe(dx > 0 ? "right" : "left", dx);
      }
    },
    onPointerCancel: settle,
    onClickCapture(event: MouseEvent) {
      // One that comes from the swipe itself is meant.
      if (!skipClick.current || !event.isTrusted) return;
      skipClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
