import type { StaticImageData } from "next/image";
import type { Bag } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import type { BagColor, BagKind } from "../bags";
import toiletry from "./pictures/shut-toiletry.webp";
import backpack from "./pictures/stand-backpack.webp";
import carryOn from "./pictures/stand-carry-on.webp";
import duffel from "./pictures/stand-duffel.webp";
import garment from "./pictures/stand-garment.webp";
import handbag from "./pictures/stand-handbag.webp";
import suitcase from "./pictures/stand-suitcase.webp";
import tote from "./pictures/stand-tote.webp";

/** One picture per kind holds it in every color, side by side, in this order. */
const COLORS: (BagColor | "plain")[] = [
  "plain",
  "black",
  "grey",
  "blue",
  "teal",
  "olive",
  "brown",
  "rose",
  "plum",
];

/** How each kind stands on the bed. */
const STANDING: Record<BagKind, StaticImageData> = {
  suitcase,
  carry_on: carryOn,
  backpack,
  duffel,
  tote,
  handbag,
  toiletry,
  garment,
  other: tote,
};

/** How high a bag stands beside a suitcase. */
const HEIGHTS: Record<BagKind, number> = {
  suitcase: 0.92,
  carry_on: 1,
  backpack: 0.9,
  duffel: 0.78,
  tote: 0.86,
  handbag: 0.76,
  toiletry: 0.48,
  garment: 1.12,
  other: 0.86,
};

/** The height of a bag among others, when a carry-on is this high. */
export const standingHeight = (kind: string, carryOn: number) =>
  Math.round(carryOn * (HEIGHTS[kind as BagKind] ?? 1));

/** A closed bag in its own color. */
export function BagPicture({
  bag,
  height,
  className,
}: {
  bag: Pick<Bag, "kind" | "color">;
  /** In pixels. Its width follows from its own shape. */
  height: number;
  className?: string;
}) {
  const sheet = STANDING[bag.kind as BagKind] ?? suitcase;
  const at = Math.max(0, COLORS.indexOf(bag.color as BagColor));
  const width = (height * sheet.width) / COLORS.length / sheet.height;
  return (
    <span
      aria-hidden
      className={cn("relative block shrink-0 overflow-hidden", className)}
      style={{ height, width }}
    >
      {/* biome-ignore lint/performance/noImgElement: a small drawing that ships with the app */}
      <img
        src={sheet.src}
        alt=""
        draggable={false}
        className="absolute top-0 h-full w-auto max-w-none"
        style={{ left: -at * width }}
      />
    </span>
  );
}
