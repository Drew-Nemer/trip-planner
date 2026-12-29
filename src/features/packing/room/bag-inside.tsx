"use client";

import { type CSSProperties, useMemo, useState } from "react";
import { frost } from "@/components/kit/day";
import { DragPiece } from "@/components/kit/motion";
import type { PackingItem } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { IN_BAG } from "../drop";
import { usePacking } from "../selection";
import { withAmount } from "../typing";
import { Hanger } from "./hanger";
import { HoldToEdit } from "./hold-to-edit";
import type { Inside, Spot } from "./lay";
import { OwnerLabel } from "./owner-label";
import type { OwnerMark } from "./owners";
import { type Floors, hangIn, lieIn, lookAlikes, pileIn, TALL } from "./packed";
import type { Cell, Fanned, Pile } from "./piles";
import styles from "./room.module.css";
import { artFor } from "./thing-art";
import { useTap } from "./use-tap";

type Marks = ReadonlyMap<string, OwnerMark>;
type Box = Pick<Cell, "x" | "y" | "w" | "h"> & { turn?: number };

/** A place in both drawings: the tall one, and the wide one of a computer. */
export function placed(tall: Box, wide: Box, row = 0) {
  return {
    "--row": row,
    "--x": tall.x,
    "--y": tall.y,
    "--w": tall.w,
    "--h": tall.h,
    "--turn": tall.turn ?? 0,
    "--wide-x": wide.x,
    "--wide-y": wide.y,
    "--wide-w": wide.w,
    "--wide-h": wide.h,
  } as CSSProperties;
}

/** Each thing on its own. A tap takes it out, and so does carrying it out. */
export function Spread({
  things,
  hangs = false,
  floors,
  there,
  marks,
  onEdit,
  elsewhere = 0,
  onMore,
}: {
  /** From the first packed to the last. */
  things: PackingItem[];
  /** On a rail, instead of lying down. */
  hangs?: boolean;
  /** The room they have in each drawing. */
  floors: { tall: Inside; wide: Inside };
  /** What was in the bag when it was opened; anything else lands in it. */
  there: ReadonlySet<string>;
  marks: Marks;
  onEdit: (id: string) => void;
  /** How many there is no room for in other parts of the bag. */
  elsewhere?: number;
  /** Shows the ones there is no room for. Without it nothing here says so. */
  onMore?: () => void;
}) {
  const { tick } = usePacking();
  const tap = useTap();
  const key = [
    floors.tall.height,
    floors.wide.height,
    ...things.map((item) => item.id),
  ].join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: where things lie only depends on which things there are and their room
  const { tall, wide } = useMemo(() => {
    const lay = hangs ? hangIn : lieIn;
    const tall = lay(floors.tall, things);
    // The same ones in both drawings.
    const shown = things.filter(({ id }) => !tall.hidden.includes(id));
    return { tall, wide: lay(floors.wide, shown) };
  }, [key]);
  const art = new Map(things.map((item) => [item.id, artFor(item)]));
  const alike = lookAlikes(things);
  const wideSpots = new Map(wide.spots.map((spot) => [spot.id, spot]));
  const thing = (spot: Spot) => {
    const item = things.find(({ id }) => id === spot.id);
    if (!item) return null;
    const mark = marks.get(item.person_id ?? "");
    return (
      <HoldToEdit
        key={spot.id}
        onEdit={() => onEdit(spot.id)}
        className={styles.lying}
        style={placed(spot, wideSpots.get(spot.id) ?? spot, spot.row)}
      >
        <DragPiece
          id={item.id}
          type={IN_BAG}
          axis="none"
          aria-label={`${mark ? `${mark.name}’s ` : ""}${item.name}, packed. Take it out`}
          onActivate={() => tap(() => tick(item.id, false))}
        >
          <span
            className={cn(
              "block size-full",
              !there.has(item.id) && "animate-land",
            )}
          >
            {hangs && <Hanger />}
            <span className={styles.drawn}>{art.get(item.id)?.picture}</span>
          </span>
          <OwnerLabel mark={mark} />
          {alike.has(item.id) && (
            <span aria-hidden className={styles.whichOne}>
              {item.name}
            </span>
          )}
          <span aria-hidden className={cn(frost("words"), styles.nameTag)}>
            {withAmount(item)}
          </span>
        </DragPiece>
      </HoldToEdit>
    );
  };
  const hidden = tall.hidden.length + elsewhere;
  return (
    <>
      {tall.spots.map(thing)}
      {onMore && hidden > 0 && (
        <button
          type="button"
          className={cn(
            frost("words"),
            styles.more,
            "z-10 min-h-9 cursor-pointer rounded-full px-3 text-sm font-bold",
          )}
          onClick={onMore}
        >
          +{hidden} more
        </button>
      )}
    </>
  );
}

/** A full bag: a pile for each kind of thing. A tap spreads it. */
export function Piles({
  piles,
  floors,
  organizers,
  marks,
  onOpen,
}: {
  piles: Pile[];
  floors: Floors;
  /** How many small bags lie in front of them. */
  organizers: number;
  marks: Marks;
  onOpen: (key: string) => void;
}) {
  // What was there when the piles were shown does not land again.
  const [there] = useState(
    () => new Set(piles.flatMap(({ items }) => items.map(({ id }) => id))),
  );
  const key = [
    organizers,
    ...piles.map(({ items }) => items.map(({ id }) => id)),
  ].join("|");
  // biome-ignore lint/correctness/useExhaustiveDependencies: where piles lie only depends on what is on them
  const { tall, wide } = useMemo(
    () => ({
      tall: pileIn(floors.tall, piles, organizers).piles,
      wide: pileIn(floors.wide, piles, organizers).piles,
    }),
    [key],
  );
  return piles.map(({ key, label, items }, at) => (
    <button
      key={key}
      type="button"
      className={cn(styles.lying, styles.pile)}
      style={placed(tall[at].cell, wide[at].cell)}
      aria-label={`${label}, ${items.length} ${items.length === 1 ? "thing" : "things"}. Look through them`}
      onClick={() => onOpen(key)}
    >
      <Fan
        items={items}
        tall={tall[at].things}
        wide={wide[at].things}
        marks={marks}
        there={there}
      />
      <span className={styles.plate} aria-hidden>
        {label} <span>{items.length}</span>
      </span>
    </button>
  ));
}

/** The top things of a pile, one looking out from behind the other. */
function Fan({
  items,
  tall,
  wide,
  marks,
  there,
}: {
  items: PackingItem[];
  tall: Fanned[];
  wide: Fanned[];
  marks: Marks;
  there: ReadonlySet<string>;
}) {
  return tall.map((spot, at) => {
    const item = items.find(({ id }) => id === spot.id);
    return (
      item && (
        <span
          key={spot.id}
          className={cn(styles.fanned, !there.has(spot.id) && "animate-land")}
          style={placed(spot, wide[at])}
          aria-hidden
        >
          <span className={styles.drawn}>{artFor(item).picture}</span>
          <OwnerLabel mark={marks.get(item.person_id ?? "")} />
        </span>
      )
    );
  });
}

/** The piles again, still, for the small bag in the View menu. */
export function StillPiles({
  piles,
  organizers,
}: {
  piles: Pile[];
  organizers: number;
}) {
  return pileIn(TALL, piles, organizers).piles.map(({ cell, things }, at) => (
    <span
      key={piles[at].key}
      className={styles.lying}
      style={placed(cell, cell)}
    >
      <Fan
        items={piles[at].items}
        tall={things}
        wide={things}
        marks={new Map()}
        there={new Set(things.map(({ id }) => id))}
      />
    </span>
  ));
}
