import type { StaticImageData } from "next/image";
import type { CSSProperties } from "react";
import {
  BAG_COLOR_VALUES,
  type BagColor,
  type BagKind,
  readKind,
} from "@/features/packing/bags";
import type { Bag } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import backpack from "./bags/backpack.webp";
import carryOn from "./bags/carry-on.webp";
import carton from "./bags/carton.webp";
import cube from "./bags/cube.webp";
import cubeEmpty from "./bags/cube-empty.webp";
import duffel from "./bags/duffel.webp";
import garment from "./bags/garment.webp";
import garmentFolded from "./bags/garment-folded.webp";
import handbag from "./bags/handbag.webp";
import jewelry from "./bags/jewelry.webp";
import pouch from "./bags/pouch.webp";
import shoeBag from "./bags/shoe-bag.webp";
import suitcase from "./bags/suitcase.webp";
import toiletry from "./bags/toiletry.webp";
import tote from "./bags/tote.webp";
import zipBag from "./bags/zip-bag.webp";
import zipBagEmpty from "./bags/zip-bag-empty.webp";

/** A carton is a carton, and a zip bag is clear. */
const ONE_COLOR = new Set([carton, zipBag, zipBagEmpty]);
/** Every other file is a row: plain first, then the colors in order. */
const COLORS_IN_ROW = 1 + BAG_COLOR_VALUES.length;

const ROWS: Record<BagKind, StaticImageData> = {
  suitcase,
  carry_on: carryOn,
  backpack,
  duffel,
  tote,
  handbag,
  toiletry,
  garment,
  zip_bag: zipBag,
  cube,
  pouch,
  shoe_bag: shoeBag,
  jewelry,
  other: carton,
};
/** The ones that show what is in them, with nothing in them. */
const EMPTY: Partial<typeof ROWS> = { zip_bag: zipBagEmpty, cube: cubeEmpty };
/** Folded over, to lie in another bag. */
const FOLDED: Partial<typeof ROWS> = { garment: garmentFolded };

/**
 * Where a bag's drawing is: one file for each kind, holding every color side
 * by side. Everything that shows a bag reads this, so a bag looks the same
 * while packing, on the profile and at the door.
 */
export function bagDrawing(
  bag: Pick<Bag, "kind" | "color"> & { inside?: string | null },
  isEmpty = false,
) {
  const kind = readKind(bag.kind);
  const picture =
    (bag.inside && FOLDED[kind]) || (isEmpty && EMPTY[kind]) || ROWS[kind];
  const cells = ONE_COLOR.has(picture) ? 1 : COLORS_IN_ROW;
  // An unknown color is found nowhere, which lands on plain.
  const cell =
    cells > 1 ? BAG_COLOR_VALUES.indexOf(bag.color as BagColor) + 1 : 0;
  return {
    picture,
    cells,
    cell,
    /** Its width for each pixel of height. */
    shape: picture.width / cells / picture.height,
  };
}

/**
 * A bag standing up, drawn as its kind and in its own color, so two
 * suitcases can be told apart. It fits the height it is given with
 * `--tall`, and narrows a wide bag to `--wide`. It only decorates: the bag's
 * name is always written beside it.
 */
export function BagPicture({
  bag,
  className,
}: {
  /** One that lies in another bag is drawn the way it lies there. */
  bag: Pick<Bag, "kind" | "color"> & { inside?: string | null };
  className?: string;
}) {
  const { picture, cells, cell, shape } = bagDrawing(bag);
  return (
    <span
      aria-hidden
      className={cn(
        "block w-[min(var(--wide,5.5rem),calc(var(--tall,5rem)*var(--shape)))] bg-no-repeat",
        className,
      )}
      style={
        {
          "--shape": shape,
          aspectRatio: "var(--shape)",
          backgroundImage: `url(${picture.src})`,
          backgroundSize: `${cells * 100}% 100%`,
          backgroundPosition: `${cells > 1 ? (cell / (cells - 1)) * 100 : 0}% 0`,
        } as CSSProperties
      }
    />
  );
}
