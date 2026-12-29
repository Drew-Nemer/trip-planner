"use client";

import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useReducedMotion } from "@/components/kit/motion";
import { eased, GLIDE_MS, heldBack, poseAt, restAt, startAfter } from "./glide";

/** A finger has to move this far before it is a swipe and not a tap. */
const SWIPE = 8;
/** This far up or down turns to another choice. */
const TURN = 40;
/** The edge of a phone's screen belongs to its own "back" swipe. */
const EDGE = 24;
/** The speed is read over the last moments before it is let go. */
const MOMENT_MS = 90;
/** A computer's mouse need not cross the whole screen. */
const REACH = 640;

type Swipe = {
  pointer: number;
  x: number;
  y: number;
  /** Where the carousel was, and the look it was on the way to. */
  at: number;
  from: number;
  width: number;
  way?: "across" | "along";
  trail: { x: number; time: number }[];
};

/** Puts one look, or the place behind it, `d` looks from the middle. */
export const lookStyle = (d: number) => {
  const { across, up, scale, opacity } = poseAt(d);
  return {
    transform: `translateX(-50%) translate(calc(var(--pitch) * ${across}), calc(var(--tall) * ${-up})) scale(${scale})`,
    opacity,
    zIndex: 10 - Math.round(Math.abs(d) * 2),
  };
};
export const placeStyle = (d: number) => ({
  transform: `translateX(calc((100cqw + var(--seam)) * ${d}))`,
  visibility: Math.abs(d) < 1 ? ("visible" as const) : ("hidden" as const),
});

/**
 * Moves the carousel: with a finger or a mouse, by one look, or straight to
 * one further on. While it moves, only the elements are moved: the page is
 * drawn again when another look comes nearest and when it comes to rest.
 */
export function useGlide(
  stage: RefObject<HTMLElement | null>,
  {
    of,
    opensOn,
    onTurn,
  }: {
    /** What it goes through. Other ones stop whatever was moving. */
    of: readonly unknown[];
    opensOn: number;
    /** A swipe up or down: to the next choice, or the one before. */
    onTurn: (by: 1 | -1) => void;
  },
) {
  const last = of.length - 1;
  const calm = useReducedMotion();
  /** The look that what is drawn is arranged round. */
  const [rest, setRest] = useState(opensOn);
  /** The look nearest the middle, which the words are about. */
  const [near, setNear] = useState(opensOn);
  /** The look a jump goes away from, while it fades. */
  const [leaving, setLeaving] = useState<number | null>(null);
  const at = useRef(opensOn);
  const aim = useRef(opensOn);
  const frame = useRef(0);
  const swipe = useRef<Swipe | null>(null);
  /** The tap that ends a swipe is not a tap on what lies there. */
  const swiped = useRef(false);

  const paint = useCallback(() => {
    const parts = stage.current?.querySelectorAll<HTMLElement>(
      "[data-at]:not([data-leaving] *)",
    );
    for (const part of parts ?? []) {
      const place = Number(part.dataset.at);
      // The first and the last place stay where they are when pulled past.
      const here = Math.min(last, Math.max(0, at.current));
      const { style } = part;
      if (part.dataset.is === "place") {
        Object.assign(style, placeStyle(place - here));
      } else {
        const { zIndex, opacity, ...pose } = lookStyle(place - at.current);
        style.transform = pose.transform;
        style.opacity = String(opacity);
        style.zIndex = String(zIndex);
      }
    }
    setNear(Math.min(last, Math.max(0, Math.round(at.current))));
  }, [stage, last]);

  const stop = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  };

  const settle = (to: number) => {
    stop();
    at.current = to;
    aim.current = to;
    setRest(to);
    setNear(to);
  };

  const glideTo = (to: number, start?: number) => {
    stop();
    aim.current = to;
    const from = at.current;
    const started = performance.now();
    const step = (time: number) => {
      const part = Math.min(1, Math.max(0, time - started) / GLIDE_MS);
      if (part === 1) return settle(to);
      at.current = from + (to - from) * eased(part, start);
      paint();
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  const fadeTo = (to: number) => {
    if (to !== rest) setLeaving(rest);
    settle(to);
  };

  /** To a look: gliding to the one next to it, fading to one further on. */
  const goTo = (to: number) => {
    const next = Math.min(last, Math.max(0, to));
    if (next === aim.current) return;
    if (calm || Math.abs(next - aim.current) > 1) return fadeTo(next);
    // Pressed again before it is there: it hurries to where that press was
    // going, since only what is next to that is drawn.
    const by = Math.sign(next - aim.current);
    const behind = (aim.current - at.current) * by;
    if (behind > 1) at.current = aim.current - by;
    setRest(aim.current);
    glideTo(next);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: other looks
  useLayoutEffect(() => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    swipe.current = null;
  }, [of]);

  // What is drawn anew is put where the carousel is, moving or not.
  // biome-ignore lint/correctness/useExhaustiveDependencies: after each drawing
  useLayoutEffect(() => {
    if (!frame.current && !swipe.current) {
      at.current = rest;
      aim.current = rest;
    }
    paint();
  }, [rest, of, paint]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // A browser that takes the swipe for a scroll of its own as well leaves out
  // the next tap, as the one that stops the scrolling.
  useEffect(() => {
    const own = (event: TouchEvent) => {
      if (swipe.current?.way && event.cancelable) event.preventDefault();
    };
    const box = stage.current;
    box?.addEventListener("touchmove", own, { passive: false });
    return () => box?.removeEventListener("touchmove", own);
  }, [stage]);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    swiped.current = false;
    const { clientX: x, clientY: y, pointerId, pointerType } = event;
    const width = event.currentTarget.clientWidth;
    const byFinger = pointerType === "touch";
    if (event.button !== 0 || !event.isPrimary) return;
    if (byFinger && (x < EDGE || x > width - EDGE)) return;
    // A finger that comes down on the way catches it where it is.
    if (frame.current) {
      stop();
      setRest(aim.current);
    }
    swipe.current = {
      pointer: pointerId,
      x,
      y,
      at: at.current,
      from: aim.current,
      width: Math.min(width, REACH),
      trail: [{ x, time: event.timeStamp }],
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const now = swipe.current;
    if (!now || now.pointer !== event.pointerId) return;
    const dx = event.clientX - now.x;
    const dy = event.clientY - now.y;
    if (!now.way) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
      now.way = Math.abs(dx) >= Math.abs(dy) ? "across" : "along";
      swiped.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (now.way === "along") return;
    const time = event.timeStamp;
    now.trail = now.trail.filter((spot) => time - spot.time < MOMENT_MS);
    now.trail.push({ x: event.clientX, time });
    if (calm) return;
    at.current = heldBack(now.at - dx / now.width, last);
    paint();
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    const now = swipe.current;
    if (!now || now.pointer !== event.pointerId) return;
    swipe.current = null;
    if (now.way === "along") {
      const dy = event.clientY - now.y;
      if (Math.abs(dy) > TURN) onTurn(dy < 0 ? 1 : -1);
    }
    const [first] = now.trail;
    const past = event.timeStamp - first.time;
    const speed = past > 0 ? (first.x - event.clientX) / past : 0;
    const gone = now.at - (event.clientX - now.x) / now.width;
    const to =
      now.way === "across" ? restAt(now.from, gone, speed, last) : now.from;
    if (calm) fadeTo(to);
    else if (at.current !== to)
      glideTo(to, startAfter(speed / now.width, to - at.current));
  };

  /** The browser took the finger over, to scroll or to go back. */
  const onPointerCancel = () => {
    const now = swipe.current;
    swipe.current = null;
    if (now && at.current !== now.from) glideTo(now.from);
  };

  return {
    rest,
    near,
    leaving,
    hasLeft: useCallback(() => setLeaving(null), []),
    goTo,
    /** One look on or back from the one it is on the way to. */
    step: (by: 1 | -1) => goTo(aim.current + by),
    /** Without any movement, for when the looks themselves have changed. */
    show: (to: number) => {
      setRest(to);
      setNear(to);
      setLeaving(null);
    },
    /** Whether the finger that was just lifted had swiped. */
    hasSwiped: () => swiped.current,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
  };
}
