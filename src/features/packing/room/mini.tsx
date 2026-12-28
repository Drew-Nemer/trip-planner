"use client";

import type { CSSProperties } from "react";
import { BAGS } from "@/components/kit/day";
import type { Bag, PackingItem } from "@/lib/database.types";
import type { Leg } from "../leg";
import { lieIn, packedOf, TALL } from "./packed";
import { openCase } from "./pictures";
import styles from "./room.module.css";
import { standsAs } from "./standing";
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
  return (
    <span className={styles.mini}>
      {/* biome-ignore lint/performance/noImgElement: a small drawing that ships with the app */}
      <img src={openCase(bag.color).tall.src} alt="" />
      {lieIn(TALL, packed).spots.map(({ id, x, y, w, h, turn, row }) => {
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
      })}
    </span>
  );
}

/** The bags standing in a row, just as small. */
export function MiniBags({ bags }: { bags: Bag[] }) {
  return (
    <span className="flex w-full items-end justify-center self-center px-1">
      {(bags.length > 0 ? bags.slice(0, 3).map(standsAs) : ["suitcase"]).map(
        (kind, at) => (
          // biome-ignore lint/performance/noImgElement: a small drawing that ships with the app
          <img
            // biome-ignore lint/suspicious/noArrayIndexKey: two bags can look the same, and none of them moves
            key={at}
            src={BAGS[kind as keyof typeof BAGS].src}
            alt=""
            className="h-9 w-1/3 object-contain object-bottom"
          />
        ),
      )}
    </span>
  );
}
