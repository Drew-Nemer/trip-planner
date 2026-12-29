"use client";

import type { CSSProperties } from "react";
import type { Bag, PackingItem } from "@/lib/database.types";
import type { Leg } from "../leg";
import { StillPiles } from "./bag-inside";
import { BagPicture } from "./bag-picture";
import { lieIn, MOST_PILES, packedOf, TALL } from "./packed";
import { openCase } from "./pictures";
import { isPiled, pilesOf } from "./piles";
import styles from "./room.module.css";
import { artFor } from "./thing-art";

/** A bag open with its things in it, as small as a picture in a menu. */
export function MiniBag({
  bag,
  items,
  leg,
}: {
  bag: Bag;
  items: PackingItem[];
  leg: Leg;
}) {
  const packed = packedOf(items, bag.id, leg);
  const piles = pilesOf(packed, MOST_PILES);
  return (
    <span className={styles.mini}>
      {/* biome-ignore lint/performance/noImgElement: a small drawing that ships with the app */}
      <img src={openCase(bag.color).tall.src} alt="" />
      {isPiled(piles) ? (
        <StillPiles piles={piles} />
      ) : (
        lieIn(TALL, packed).spots.map(({ id, x, y, w, h, turn, row }) => {
          const item = packed.find((one) => one.id === id);
          return (
            item && (
              <span
                key={id}
                className={styles.lying}
                style={
                  {
                    "--row": row,
                    "--x": x,
                    "--y": y,
                    "--w": w,
                    "--h": h,
                    "--turn": turn,
                  } as CSSProperties
                }
              >
                <span className={styles.drawn}>{artFor(item).picture}</span>
              </span>
            )
          );
        })
      )}
    </span>
  );
}

const PLAIN = { kind: "suitcase", color: null };

/** The bags standing in a row, just as small. */
export function MiniBags({ bags }: { bags: Bag[] }) {
  return (
    <span className="flex w-full items-end justify-center gap-1 self-center px-1">
      {(bags.length > 0 ? bags.slice(0, 3) : [PLAIN]).map((bag, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: two bags can look the same, and none of them moves
        <BagPicture key={at} bag={bag} height={34} />
      ))}
    </span>
  );
}
