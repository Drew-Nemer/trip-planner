import { bagDrawing } from "@/features/pictures/bag-picture";
import type { Bag } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { type BagKind, readKind } from "../bags";

/** How high a bag stands beside a carry-on. */
const HEIGHTS: Record<BagKind, number> = {
  suitcase: 0.92,
  carry_on: 1.08,
  backpack: 0.9,
  duffel: 0.74,
  tote: 0.84,
  handbag: 0.72,
  toiletry: 0.42,
  garment: 1.12,
  zip_bag: 0.46,
  cube: 0.5,
  pouch: 0.34,
  shoe_bag: 0.54,
  jewelry: 0.4,
  other: 0.7,
};

/** The height of a bag among others, when a carry-on is this high. */
export const standingHeight = (kind: string, carryOn: number) =>
  Math.round(carryOn * HEIGHTS[readKind(kind)]);

/** A closed bag in its own color, standing on the floor of its box. */
export function BagPicture({
  bag,
  height,
  isEmpty,
  className,
}: {
  /** One that lies in another bag is drawn the way it lies there. */
  bag: Pick<Bag, "kind" | "color"> & { inside?: string | null };
  /** In pixels, or any CSS length. Its width follows from its own shape. */
  height: number | string;
  /** Nothing is in it, which a bag that can be seen through shows. */
  isEmpty?: boolean;
  className?: string;
}) {
  const { picture, cell, shape } = bagDrawing(bag, isEmpty);
  const tall = typeof height === "number" ? `${height}px` : height;
  return (
    <span
      aria-hidden
      className={cn("relative block shrink-0 overflow-hidden", className)}
      style={{ height: tall, width: `calc(${tall} * ${shape})` }}
    >
      {/* biome-ignore lint/performance/noImgElement: a small drawing that ships with the app */}
      <img
        // A new one, so another drawing never shows in this one's measures.
        key={picture.src}
        src={picture.src}
        alt=""
        draggable={false}
        className="absolute top-0 h-full w-auto max-w-none"
        style={{ left: `${-100 * cell}%` }}
      />
    </span>
  );
}
