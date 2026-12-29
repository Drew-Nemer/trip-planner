"use client";

import { type CSSProperties, type ReactNode, useMemo } from "react";
import { layOut, type Spot } from "@/features/packing/room/lay";
import { artFor } from "@/features/packing/room/thing-art";
import type { PackingItem } from "@/lib/database.types";
import styles from "./bag.module.css";

/** How much smaller things may get before the ones packed first are hidden. */
const CLOSER = [1, 1.3, 1.7, 2.2, 3, 4];

/**
 * Where the packed pieces lie, in percent of the inside. Unlike the bag on the
 * packing page, this one shows every piece: it only holds one look, and each
 * of them can be taken out again.
 */
function lieIn(
  things: { id: string; w: number; h: number }[],
  width: number,
  height: number,
): (Spot & { style: CSSProperties })[] {
  for (const by of CLOSER) {
    const inside = { width: width * by, height: height * by, scale: 1 };
    const { spots, hidden } = layOut(things, inside);
    if (hidden.length > 0 && by !== CLOSER.at(-1)) continue;
    return spots.map((spot) => ({
      ...spot,
      style: {
        left: `${(spot.x / inside.width) * 100}%`,
        top: `${(spot.y / inside.height) * 100}%`,
        width: `${(spot.w / inside.width) * 100}%`,
        height: `${(spot.h / inside.height) * 100}%`,
        rotate: `${spot.turn}deg`,
      },
    }));
  }
  return [];
}

/**
 * The pieces lying in the bag, drawn as on the packing page. It fills the
 * inside it is placed on; `width` and `height` are the inside's shape, in the
 * packing page's own units, so a larger one draws the same pieces smaller.
 */
export function BagInside({
  pieces,
  width,
  height,
  children,
}: {
  pieces: PackingItem[];
  width: number;
  height: number;
  /** Wraps one piece's picture, to make it a button. */
  children?: (piece: PackingItem, picture: ReactNode) => ReactNode;
}) {
  const key = pieces
    .map(({ id, name, look }) => `${id}${name}${JSON.stringify(look)}`)
    .join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: how they lie depends only on which pieces these are and how they look
  const lying = useMemo(() => {
    const art = new Map(pieces.map((piece) => [piece.id, artFor(piece)]));
    const things = pieces.map(({ id }) => {
      const { w = 0, h = 0 } = art.get(id) ?? {};
      return { id, w, h };
    });
    return lieIn(things, width, height).map((spot) => ({
      ...spot,
      picture: art.get(spot.id)?.picture,
    }));
  }, [key, width, height]);

  return lying.map(({ id, style, picture }) => {
    const piece = pieces.find((each) => each.id === id);
    return (
      piece && (
        <span key={id} className={styles.thing} style={style}>
          {children ? children(piece, picture) : picture}
        </span>
      )
    );
  });
}
