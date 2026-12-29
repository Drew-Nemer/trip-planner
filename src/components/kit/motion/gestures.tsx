"use client";

import type { LucideIcon } from "lucide-react";
import {
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import { EDGE_GUARD, HOLD_MS, HOLD_SLOP, swipeDone, swipeStart } from "./logic";
import styles from "./motion.module.css";
import { useReducedMotion } from "./use-reduced-motion";

export type SwipeAction = {
  /** The word shown under the row while it slides: "Packed". */
  label: string;
  icon?: LucideIcon;
  /** "done" is teal, for finishing something. "plain" is ink. */
  tone?: "done" | "plain";
  onSwipe: () => void;
};

/** When a nudge starts, turns back and is over, in milliseconds. */
const NUDGE = { out: 700, back: 1500, end: 1760 };
/** How far it slides: enough to read the word underneath. */
const NUDGE_BY = 104;

/**
 * A row you can swipe sideways with a finger to finish it: swipe a thing on
 * the packing list to the right and it is packed. The row slides with the
 * finger and uncovers what the swipe will do; past a third of the way, or
 * with a quick flick, letting go does it, and the row springs back. Let go
 * sooner and nothing happens.
 *
 * It never fights the phone: a touch that starts at the very edge of the
 * screen is left for the iPhone's swipe back, and a finger that moves up or
 * down scrolls the page as usual.
 *
 * Swiping is a shortcut, never the only way. The row needs a visible control
 * (a tick box, a button) that does the same, which is also what a mouse and
 * the keyboard use. `onSwipe` only reports the swipe: the screen changes its
 * own state and offers Undo with `toast()` from the kit.
 */
export function SwipeRow({
  right,
  left,
  disabled = false,
  nudge = false,
  children,
  className,
  faceClassName,
}: {
  /** What a swipe to the right does. */
  right?: SwipeAction;
  /** What a swipe to the left does. */
  left?: SwipeAction;
  disabled?: boolean;
  /**
   * Slides the row open and back once, to show that it can be swiped. For one
   * row, the first time someone sees the list; the screen decides when.
   */
  nudge?: boolean;
  children: ReactNode;
  className?: string;
  /**
   * The row's own surface. It needs a solid background, at least while it has
   * `data-side`, which is while it is open.
   */
  faceClassName?: string;
}) {
  const row = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const slide = useRef<{
    pointer: number;
    x: number;
    y: number;
    width: number;
    since: number;
    dx: number;
    sliding: boolean;
  } | null>(null);
  const skipClick = useRef(false);
  const [side, setSide] = useState<"right" | "left" | null>(null);
  const [armed, setArmed] = useState(false);
  const still = useReducedMotion();
  const way = right ? "right" : left ? "left" : null;

  useEffect(() => {
    if (!nudge || !way || still) return;
    // A finger that got there first knows already.
    const step = (at: number, act: () => void) =>
      window.setTimeout(() => !slide.current && act(), at);
    const slideTo = (dx: number) =>
      face.current?.style.setProperty("--dx", `${dx}px`);
    const steps = [
      step(NUDGE.out, () => {
        setSide(way);
        setArmed(true);
        slideTo(way === "right" ? NUDGE_BY : -NUDGE_BY);
      }),
      step(NUDGE.back, () => slideTo(0)),
      step(NUDGE.end, () => {
        setSide(null);
        setArmed(false);
      }),
    ];
    return () => {
      for (const one of steps) window.clearTimeout(one);
    };
  }, [nudge, way, still]);

  // Once a row is sliding, the page must not start to scroll under it. Only
  // a listener that is allowed to cancel the touch can promise that.
  useEffect(() => {
    const element = row.current;
    if (!element) return;
    const hold = (event: TouchEvent) => {
      if (slide.current?.sliding && event.cancelable) event.preventDefault();
    };
    element.addEventListener("touchmove", hold, { passive: false });
    return () => element.removeEventListener("touchmove", hold);
  }, []);

  function settle() {
    slide.current = null;
    setSide(null);
    setArmed(false);
    face.current?.removeAttribute("data-sliding");
    face.current?.style.removeProperty("--dx");
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    // A mouse uses the row's own control; swiping is for fingers and pens.
    if (disabled || event.pointerType === "mouse" || !(right || left)) return;
    if (
      event.clientX < EDGE_GUARD ||
      event.clientX > window.innerWidth - EDGE_GUARD
    ) {
      return;
    }
    slide.current = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      width: event.currentTarget.offsetWidth,
      since: event.timeStamp,
      dx: 0,
      sliding: false,
    };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const now = slide.current;
    if (!now || now.pointer !== event.pointerId) return;
    const dx = event.clientX - now.x;
    if (!now.sliding) {
      const start = swipeStart(dx, event.clientY - now.y, {
        right: Boolean(right),
        left: Boolean(left),
      });
      if (start === "scroll") settle();
      if (start !== "swipe") return;
      now.sliding = true;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // The finger has already gone; the release will tidy up.
      }
      face.current?.setAttribute("data-sliding", "");
    }
    // The side with nothing behind it barely gives.
    const open = dx > 0 ? Boolean(right) : Boolean(left);
    now.dx = open ? dx : dx * 0.15;
    face.current?.style.setProperty("--dx", `${now.dx}px`);
    const nextSide = open ? (dx > 0 ? "right" : "left") : null;
    const nextArmed = open && swipeDone(now.dx, now.width, Infinity);
    if (nextSide !== side) setSide(nextSide);
    if (nextArmed !== armed) setArmed(nextArmed);
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const now = slide.current;
    if (!now?.sliding) return settle();
    const action = now.dx > 0 ? right : left;
    const done = swipeDone(now.dx, now.width, event.timeStamp - now.since);
    // The click that follows a swipe is not a tap on the row.
    skipClick.current = true;
    window.setTimeout(() => {
      skipClick.current = false;
    }, 400);
    settle();
    if (done) action?.onSwipe();
  }

  function onClickCapture(event: MouseEvent) {
    if (!skipClick.current) return;
    skipClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  const shown = side === "right" ? right : side === "left" ? left : null;
  const Icon = shown?.icon;
  return (
    <div
      ref={row}
      className={cn(styles.swipe, className)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={settle}
      onClickCapture={onClickCapture}
    >
      {shown && (
        <div
          aria-hidden="true"
          className={styles.swipeUnder}
          data-side={side}
          data-tone={shown.tone ?? "done"}
          data-armed={armed ? "" : undefined}
        >
          <span className={styles.swipeWord}>
            {Icon && <Icon className="size-4" />}
            {shown.label}
          </span>
        </div>
      )}
      <div
        ref={face}
        className={cn(styles.swipeFace, faceClassName)}
        data-side={side ?? undefined}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Press and hold: calls `onHold` when a finger or the mouse rests on the
 * element for about a third of a second without moving. Moving first means
 * scrolling, so the hold is dropped. Spread `handlers` on the element and
 * set `data-holding` from `holding` if it should show the press.
 *
 * A hold is hidden: nothing on screen says it is there. Use it only as a
 * shortcut to something a visible button also does.
 */
export function usePressAndHold(
  onHold: () => void,
  { delay = HOLD_MS, disabled = false } = {},
) {
  const [holding, setHolding] = useState(false);
  const press = useRef<{ x: number; y: number; timer: number } | null>(null);
  const skipClick = useRef(false);
  const held = useRef(onHold);
  useEffect(() => {
    held.current = onHold;
  }, [onHold]);
  useEffect(() => () => window.clearTimeout(press.current?.timer), []);

  function stop() {
    window.clearTimeout(press.current?.timer);
    press.current = null;
    setHolding(false);
  }

  return {
    holding,
    handlers: {
      onPointerDown(event: PointerEvent) {
        if (disabled || event.button !== 0) return;
        const timer = window.setTimeout(() => {
          press.current = null;
          setHolding(false);
          // The click that ends a hold is not a tap.
          skipClick.current = true;
          window.setTimeout(() => {
            skipClick.current = false;
          }, 1200);
          ignoreRelease();
          held.current();
        }, delay);
        press.current = { x: event.clientX, y: event.clientY, timer };
        setHolding(true);
      },
      onPointerMove(event: PointerEvent) {
        const now = press.current;
        if (!now) return;
        const moved = Math.hypot(event.clientX - now.x, event.clientY - now.y);
        if (moved > HOLD_SLOP) stop();
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onPointerLeave: stop,
      // A long press must not open the phone's own menu instead.
      onContextMenu(event: MouseEvent) {
        if (press.current || skipClick.current) event.preventDefault();
      },
      onClickCapture(event: MouseEvent) {
        if (!skipClick.current) return;
        skipClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
    },
  };
}

/**
 * The finger that held is still down when a panel opens under it. Lifting it
 * is not a tap on whatever is there by then, such as a date.
 */
function ignoreRelease() {
  const release = new AbortController();
  const once = { capture: true, passive: false, signal: release.signal };
  const ignore = (event: TouchEvent) => {
    if (event.type === "touchend") event.preventDefault();
    release.abort();
  };
  // A new touch means that this one ended without a word.
  for (const type of ["touchend", "touchcancel", "touchstart"] as const) {
    window.addEventListener(type, ignore, once);
  }
}

/**
 * The ready-made press and hold: wraps a row and sinks a little while the
 * hold builds, so it is felt before it fires.
 */
export function PressAndHold({
  onHold,
  disabled = false,
  children,
  className,
}: {
  onHold: () => void;
  disabled?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { holding, handlers } = usePressAndHold(onHold, { disabled });
  return (
    <div
      className={cn(styles.hold, className)}
      data-holding={holding ? "" : undefined}
      {...handlers}
    >
      {children}
    </div>
  );
}
