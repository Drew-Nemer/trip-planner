"use client";

import type { CSSProperties, ReactNode } from "react";
import { ToPack } from "@/components/kit/day";
import { DropTarget } from "@/components/kit/motion";
import { bagDrawing } from "@/features/pictures/bag-picture";
import type { Bag } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { IN_BAG, LEFT } from "../drop";
import { placed } from "./bag-inside";
import { BagPicture } from "./bag-picture";
import type { Cell } from "./piles";
import styles from "./room.module.css";

/** The red tag gets smaller with the bag, so it never covers the next one. */
const HIGH = "min(21px, calc(20 * var(--u)))";
const TAG: CSSProperties = {
  height: HIGH,
  lineHeight: HIGH,
  padding: "0 min(7px, calc(6 * var(--u)))",
  fontSize: "min(11.5px, calc(11 * var(--u)))",
};

/**
 * A small bag lying in the open one, with its name and how much is in it. It
 * says what is missing, and nothing once it is complete. A tap opens it, and
 * a thing dropped on it goes in.
 */
export function Organizer({
  bag,
  tall,
  wide,
  packed,
  total,
  aimed,
  onOpen,
}: {
  bag: Bag;
  /** Its place in the drawing for a phone, and in the one for a computer. */
  tall: Cell;
  wide: Cell;
  packed: number;
  total: number;
  /** What is being typed goes in here. */
  aimed: boolean;
  onOpen: () => void;
}) {
  const left = total - packed;
  return (
    <div
      className={cn(styles.lying, styles.organizer)}
      style={placed(tall, wide)}
      data-aimed={aimed ? "" : undefined}
    >
      <DropTarget
        id={bag.id}
        accepts={[LEFT, IN_BAG]}
        takes="in"
        className="size-full"
      >
        <button
          type="button"
          // Where what is typed flies to, instead of the bag around it.
          data-bag={aimed ? "" : undefined}
          aria-label={`${bag.name}, ${
            total === 0 ? "nothing in it yet" : `${packed} of ${total} packed`
          }. Open it`}
          onClick={onOpen}
        >
          <ClosedBag bag={bag} isEmpty={packed === 0}>
            {left > 0 && <ToPack count={left} style={TAG} />}
          </ClosedBag>
          <span className={cn(styles.plate, "as-typed")} aria-hidden>
            {bag.name} {packed > 0 && <span>{packed}</span>}
          </span>
        </button>
      </DropTarget>
    </div>
  );
}

/** The closed bag, as large as its place and its own size allow. */
function ClosedBag({
  bag,
  isEmpty,
  children,
}: {
  bag: Bag;
  isEmpty?: boolean;
  children?: ReactNode;
}) {
  return (
    <span
      className={styles.closed}
      style={{ "--shape": bagDrawing(bag).shape } as CSSProperties}
    >
      <BagPicture
        bag={bag}
        isEmpty={isEmpty}
        height="min(var(--high), calc(var(--across) / var(--shape)))"
      />
      {children}
    </span>
  );
}

/** The same, still, for the small bag in the View menu. */
export function StillOrganizers({
  bags,
  cells,
}: {
  bags: Bag[];
  cells: Cell[];
}) {
  return bags.map((bag, at) => (
    <span
      key={bag.id}
      className={cn(styles.lying, styles.organizer)}
      style={placed(cells[at], cells[at])}
    >
      <ClosedBag bag={bag} />
    </span>
  ));
}
