"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./day.module.css";
import { fitName } from "./fit";
import { frost } from "./frost";
import { thingLabel } from "./labels";

/**
 * The frosted shelf where things wait to go into the bag, under the count. On
 * a phone it is a row above the bottom bar that slides sideways; on a computer
 * a panel beside the bag, which scrolls when the screen gives it a height.
 *
 * When everything is in, leave the things out: the count says "All packed".
 */
export function PackShelf({
  count,
  children,
  className,
}: {
  /** A `PackCount`. */
  count: ReactNode;
  /** `ShelfThing`s, each on its own or in a `DragPiece`. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label="Still to pack"
      className={cn(frost("bar"), styles.shelf, className)}
    >
      {count}
      {children && <div className={styles.things}>{children}</div>}
    </section>
  );
}

/**
 * One thing on the shelf: its picture and its name, in two lines at most. With
 * `onClick` it is a button, and a tap packs it. Without, it is only the
 * picture, to put inside a `DragPiece`.
 */
export function ShelfThing({
  name,
  forLook,
  onClick,
  children,
  className,
}: {
  name: string;
  /** The look that needs it: "Dinner". Written out on a computer. */
  forLook?: string;
  onClick?: () => void;
  /** The drawing of the thing. */
  children: ReactNode;
  className?: string;
}) {
  const inside = (
    <>
      <span className={styles.thingPicture} aria-hidden>
        {children}
      </span>
      <span className={styles.thingName} style={fitName(name)}>
        {name}
      </span>
      {forLook && <span className={styles.forLook}>For {forLook}</span>}
    </>
  );
  const shared = {
    className: cn(styles.thing, className),
    "aria-label": thingLabel(name, forLook),
  };
  if (!onClick) {
    return (
      <span {...shared} role="img">
        {inside}
      </span>
    );
  }
  return (
    <button {...shared} type="button" onClick={onClick}>
      {inside}
    </button>
  );
}
