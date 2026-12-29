"use client";

import type { CSSProperties } from "react";
import type { Bag, PackingItem } from "@/lib/database.types";
import { type BagOnTrip, insideOf, isOrganizer } from "../bags";
import type { Leg } from "../leg";
import { StillPiles } from "./bag-inside";
import { BagPicture } from "./bag-picture";
import { StillOrganizers } from "./organizers";
import { besideBags, lieIn, mostPiles, packedOf, pileIn, TALL } from "./packed";
import { openCase } from "./pictures";
import { isPiled, pilesOf } from "./piles";
import styles from "./room.module.css";
import { artFor } from "./thing-art";

/** A bag open with its things in it, as small as a picture in a menu. */
export function MiniBag({
  bag,
  bags,
  items,
  leg,
}: {
  bag: BagOnTrip;
  /** Every bag of the trip, for the small ones that lie in this one. */
  bags: BagOnTrip[];
  items: PackingItem[];
  leg: Leg;
}) {
  if (isOrganizer(bag)) return <BagPicture bag={bag} height={52} />;
  const inFront = insideOf(bags, bag.id);
  const packed = packedOf(
    items.filter((item) => item.bag_id === bag.id),
    leg,
  );
  const piles = pilesOf(packed, mostPiles(inFront.length));
  const piled = isPiled(piles);
  const beside = besideBags(TALL, packed.length, inFront.length);
  return (
    <span className={styles.mini}>
      {/* biome-ignore lint/performance/noImgElement: a small drawing that ships with the app */}
      <img src={openCase(bag.color).tall.src} alt="" />
      <StillOrganizers
        bags={inFront}
        cells={
          piled
            ? pileIn(TALL, piles, inFront.length).organizers
            : beside.organizers
        }
      />
      {piled ? (
        <StillPiles piles={piles} organizers={inFront.length} />
      ) : (
        lieIn(beside.floor, packed).spots.map(
          ({ id, x, y, w, h, turn, row }) => {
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
          },
        )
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
