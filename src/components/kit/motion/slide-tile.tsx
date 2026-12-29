"use client";

import type { LucideIcon } from "lucide-react";
import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import { TILE_FAR, tileDone } from "./flight-logic";
import { EDGE_GUARD, PULL_DISTANCE_MOUSE, swipeStart } from "./logic";
import styles from "./motion.module.css";

export type TileSlide = {
  /** One or two words, shown where the tile was: "Pack", "Take off". */
  label: string;
  icon: LucideIcon;
  /** "done" is teal, for packing. "plain" is ink. */
  tone?: "done" | "plain";
  onSlide: () => void;
};

/**
 * A small tile that slides sideways to do something with what is on it: a
 * piece she wears goes into the bag, or back out. The tile follows the
 * finger, and its empty place shows what will happen. Far enough, or with a
 * quick flick, it clicks open and letting go does it; the tile itself always
 * comes back.
 *
 * Right packs and left takes out, here as on the packing list. The arrow keys
 * do the same while the tile has the focus. Put a visible button for each
 * somewhere too: a slide is a shortcut, never the only way.
 *
 * It wraps something that can be tapped, such as a `PieceTile`. A tap still
 * does what that does.
 */
export function SlideTile({
  right,
  left,
  nudge = false,
  children,
  className,
}: {
  right?: TileSlide;
  left?: TileSlide;
  /** Slides a little by itself, once, to show that it can. For the first time. */
  nudge?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const whole = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const slide = useRef<{
    pointer: number;
    finger: boolean;
    x: number;
    y: number;
    since: number;
    dx: number;
    sliding: boolean;
  } | null>(null);
  const skipClick = useRef(false);
  const [side, setSide] = useState<"right" | "left" | null>(null);
  const [armed, setArmed] = useState(false);

  // As with `SwipeRow`: only a listener that may cancel the touch keeps the
  // page from scrolling under a tile that is already sliding.
  useEffect(() => {
    const element = whole.current;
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
    if (event.button !== 0 || !(right || left)) return;
    const finger = event.pointerType !== "mouse";
    const { clientX: x, clientY: y } = event;
    if (finger && (x < EDGE_GUARD || x > window.innerWidth - EDGE_GUARD)) {
      return;
    }
    slide.current = {
      pointer: event.pointerId,
      finger,
      x,
      y,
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
      const can = { right: Boolean(right), left: Boolean(left) };
      const start = now.finger
        ? swipeStart(dx, event.clientY - now.y, can)
        : Math.abs(dx) < PULL_DISTANCE_MOUSE
          ? "wait"
          : "swipe";
      if (start === "scroll") slide.current = null;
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
    const open = Boolean(dx > 0 ? right : left);
    now.dx = open ? dx : dx * 0.15;
    face.current?.style.setProperty("--dx", `${now.dx}px`);
    setSide(open ? (dx > 0 ? "right" : "left") : null);
    setArmed(open && Math.abs(now.dx) >= TILE_FAR);
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const now = slide.current;
    if (!now?.sliding) return settle();
    const action = now.dx > 0 ? right : left;
    const done = tileDone(now.dx, event.timeStamp - now.since);
    // The click that follows a slide is not a tap on the tile.
    skipClick.current = true;
    window.setTimeout(() => {
      skipClick.current = false;
    }, 400);
    settle();
    if (done) action?.onSlide();
  }

  function onClickCapture(event: MouseEvent) {
    if (!skipClick.current) return;
    skipClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const action =
      event.key === "ArrowRight"
        ? right
        : event.key === "ArrowLeft"
          ? left
          : undefined;
    if (!action) return;
    event.preventDefault();
    action.onSlide();
  }

  const hinting = nudge && side === null && right;
  const shown =
    side === "left" ? left : side === "right" || hinting ? right : null;
  const Icon = shown?.icon;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the tile inside is the button; this only adds a slide and the arrow keys to it
    <div
      ref={whole}
      className={cn(styles.slideTile, className)}
      data-nudge={hinting ? "" : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={settle}
      onClickCapture={onClickCapture}
      onKeyDown={onKeyDown}
    >
      {shown && Icon && (
        <span
          aria-hidden="true"
          className={styles.slidePlace}
          data-tone={shown.tone ?? "plain"}
          data-armed={armed ? "" : undefined}
        >
          <Icon />
          {shown.label}
        </span>
      )}
      <div
        ref={face}
        className={styles.slideFace}
        data-open={armed ? side : undefined}
      >
        {children}
      </div>
    </div>
  );
}
