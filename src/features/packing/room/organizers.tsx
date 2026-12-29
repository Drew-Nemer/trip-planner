"use client";

import type { CSSProperties, ReactNode } from "react";
import { DropTarget } from "@/components/kit/motion";
import { bagDrawing } from "@/features/pictures/bag-picture";
import type { Bag } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { IN_BAG, LEFT } from "../drop";
import { placed } from "./bag-inside";
import { BagPicture } from "./bag-picture";
import type { Cell } from "./piles";
import styles from "./room.module.css";

/** What a phone has room for under four small bags in a row. */
export const shortName = (name: string) =>
  name
    .replace(/^Packing cube/, "Cube")
    .replace(/^Jewelry case/, "Jewelry")
    .replace(/^Toiletry bag/, "Toiletries");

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
            {left > 0 && (
              // On a phone only the number, and the shelf says what it counts.
              <span className={styles.left} aria-hidden>
                {left}
                <span> to pack</span>
              </span>
            )}
          </ClosedBag>
          <span className={cn(styles.plate, "as-typed")} aria-hidden>
            <b className="font-[inherit] max-lg:hidden">{bag.name}</b>
            <b className="font-[inherit] lg:hidden">{shortName(bag.name)}</b>{" "}
            {packed > 0 && <span>{packed}</span>}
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
