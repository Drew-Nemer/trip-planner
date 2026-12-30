"use client";

import {
  type ComponentProps,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useRef,
} from "react";
import { cn } from "@/lib/utils";
import { leanToward } from "./logic";
import styles from "./motion.module.css";
import { useReducedMotion } from "./use-reduced-motion";

/**
 * A card with depth. It leans toward the mouse, or toward a finger while it
 * is pressed, and the `LeanLayer`s in it stand out from the card. Letting go
 * lays it flat again. It brings no look of its own: give the card inside its
 * paper, corners and picture.
 *
 * The leaning says nothing, so nothing is lost without it. With less motion
 * it stays flat.
 */
export function LeanCard({
  children,
  most = 9,
  className,
}: {
  children: ReactNode;
  /** The furthest it leans, in degrees. Large cards need less. */
  most?: number;
  className?: string;
}) {
  const still = useReducedMotion();
  const card = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  function lean(event: PointerEvent) {
    if (still || !card.current || !inner.current) return;
    // The outer box does not lean, so measuring it never feeds back.
    const { rx, ry } = leanToward(
      card.current.getBoundingClientRect(),
      event.clientX,
      event.clientY,
      most,
    );
    card.current.dataset.raised = "";
    card.current.dataset.tracking = "";
    inner.current.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    inner.current.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
  }

  function rest() {
    if (!card.current || !inner.current) return;
    delete card.current.dataset.raised;
    delete card.current.dataset.tracking;
    inner.current.style.removeProperty("--rx");
    inner.current.style.removeProperty("--ry");
  }

  return (
    <div
      ref={card}
      className={cn(styles.depth, className)}
      onPointerMove={(event) => {
        // A finger that moves is scrolling; only its press leans the card.
        if (event.pointerType !== "touch") lean(event);
      }}
      onPointerDown={lean}
      onPointerUp={(event) => {
        if (event.pointerType === "touch") rest();
      }}
      onPointerLeave={rest}
      onPointerCancel={rest}
    >
      <div ref={inner} className={styles.depthInner}>
        {children}
      </div>
    </div>
  );
}

/** A part of a `LeanCard` that stands out from it by `depth` pixels. */
export function LeanLayer({
  depth,
  children,
  className,
}: {
  depth: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(styles.depthLayer, className)}
      style={{ "--depth": `${depth}px` } as CSSProperties}
    >
      {children}
    </div>
  );
}

/**
 * A pin on a map or a board: its head and name rise on a stem when it is
 * pointed at, reached with the keyboard, or chosen, so the one you mean
 * stands above its neighbours. `head` is the drawing: a card, a picture.
 */
export function RisingPin({
  head,
  name,
  chosen = false,
  className,
  ...rest
}: {
  head: ReactNode;
  name: string;
  chosen?: boolean;
} & Omit<ComponentProps<"button">, "children" | "type" | "name">) {
  return (
    <button
      {...rest}
      type="button"
      aria-pressed={chosen}
      className={cn(styles.pin, className)}
    >
      <span className={styles.pinSpot} />
      <span className={styles.pinStem} />
      <span className={styles.pinHead}>
        {head}
        <span className={styles.pinName}>{name}</span>
      </span>
    </button>
  );
}
