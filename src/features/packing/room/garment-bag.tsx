"use client";

import { type CSSProperties, Fragment } from "react";
import type { PackingItem } from "@/lib/database.types";
import { placed, Spread } from "./bag-inside";
import type { Inside } from "./lay";
import { lieIn } from "./packed";
import { pileOf } from "./piles";
import styles from "./room.module.css";

type Place = { tall: Inside; wide: Inside };

/** Below the rail, where the hangers hook on. */
const RAIL: Place = {
  tall: { x: 83, y: 64, width: 227, height: 290, scale: 2.4 },
  wide: { x: 132, y: 137, width: 476, height: 338, scale: 2.9 },
};
/** The two mesh pockets at the foot: shoes, then everything that is small. */
const POCKETS: { shoes: Place; small: Place } = {
  shoes: {
    tall: { x: 84, y: 376, width: 100, height: 102, scale: 1.3 },
    wide: { x: 142, y: 502, width: 212, height: 130, scale: 1.7 },
  },
  small: {
    tall: { x: 206, y: 376, width: 100, height: 102, scale: 1.3 },
    wide: { x: 385, y: 502, width: 212, height: 130, scale: 1.7 },
  },
};
const IN_POCKETS = ["shoes", "small"] as const;
/** How far the mesh reaches around what is in a pocket. */
const HEM = 4;

const HANGS = new Set([
  "coats",
  "sweaters",
  "dresses",
  "bottoms",
  "tops",
  "sleepwear",
]);

/** Whether a thing hangs, stands in the shoe pocket, or goes in the other. */
function partOf(item: PackingItem): "rail" | "shoes" | "small" {
  const pile = pileOf(item);
  return pile === "shoes" ? "shoes" : HANGS.has(pile) ? "rail" : "small";
}

/**
 * What is in an open garment bag: clothes on hangers, side by side, and shoes,
 * ties and belts behind the mesh of the pockets. Each can be tapped or carried
 * out, as in any other bag.
 */
export function InGarmentBag({
  things,
  onMore,
  ...shared
}: { things: PackingItem[] } & Pick<
  Parameters<typeof Spread>[0],
  "there" | "marks" | "onEdit" | "onMore"
>) {
  const inPart = (part: ReturnType<typeof partOf>) =>
    things.filter((item) => partOf(item) === part);
  // A pocket has no room to say what it hides, so the rail counts that too.
  const hidden = IN_POCKETS.flatMap(
    (part) => lieIn(POCKETS[part].tall, inPart(part)).hidden,
  );
  return (
    <>
      <Spread
        hangs
        things={inPart("rail")}
        floors={RAIL}
        elsewhere={hidden.length}
        onMore={onMore}
        {...shared}
      />
      {IN_POCKETS.map((part) => (
        <Fragment key={part}>
          <span className={styles.pocket}>
            <Spread things={inPart(part)} floors={POCKETS[part]} {...shared} />
          </span>
          <span
            aria-hidden
            className={styles.mesh}
            style={meshOver(POCKETS[part])}
          />
        </Fragment>
      ))}
    </>
  );
}

function meshOver({ tall, wide }: Place): CSSProperties {
  const over = ({ x = 0, y = 0, width, height }: Inside) => ({
    x: x - HEM,
    y: y - HEM,
    w: width + HEM * 2,
    h: height + HEM * 2,
  });
  return placed(over(tall), over(wide));
}
