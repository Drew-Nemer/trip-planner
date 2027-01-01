import { type LucideIcon, Package } from "lucide-react";
import type { ReactNode } from "react";
import { iconFor } from "@/components/icons";
import type { Look } from "@/features/outfits/croquis/croquis";
import { lookWith } from "@/features/outfits/croquis/details";
import { drawPicture } from "@/features/outfits/croquis/piece";
import { LookPicture } from "@/features/outfits/croquis/piece-picture";
import { GarmentPicture } from "@/features/outfits/garment-picture/garment-picture";
import {
  type GarmentShape,
  garmentShapeFor,
} from "@/features/outfits/garment-picture/shapes";
import { slotByName, slotFor } from "@/features/outfits/garments";
import type { PackingItem } from "@/lib/database.types";
import { PACKING_CATEGORIES } from "../categories";
import { whatItIs } from "../details";
import { isSomethingElse } from "../words";
import { ObjectPicture } from "./object-picture";
import { type ObjectDrawing, objectNamed, objectOf } from "./objects";

/** A thing's picture, and how big it lies in an open bag on a phone. */
export type ThingArt = {
  /** Fills whatever holds it and keeps its own shape. */
  picture: ReactNode;
  w: number;
  h: number;
  /** A small object, which never lies on top of clothes. */
  isSmall?: true;
  /** The same for things that are drawn the same: three kinds of pills. */
  alike?: string;
  /** Only an icon, for want of a drawing. */
  isIcon?: true;
  /** Drawn from its look, which can be changed. */
  hasLook?: true;
};

/** Flat drawings that are a top, so the figure's own drawing is as good. */
const TOPS = new Set<GarmentShape>([
  "tshirt",
  "tank",
  "polo",
  "shirt",
  "blouse",
  "longsleeve",
  "sweater",
  "turtleneck",
  "hoodie",
  "vest",
]);

/** How big each kind lies in the bag, longest side first in mind. */
const FITS: Partial<Record<Look["draw"], { w: number; h: number }>> = {
  accessory: { w: 54, h: 80 },
  bag: { w: 56, h: 92 },
  shoes: { w: 62, h: 62 },
  socks: { w: 40, h: 74 },
  bra: { w: 58, h: 46 },
  briefs: { w: 56, h: 46 },
};
/** Clothes keep the sizes they have on the figure, up to a coat's length. */
const CLOTHES_SCALE = 0.6;
const LONGEST = 125;

function fit(width: number, height: number, box: { w: number; h: number }) {
  const by = Math.min(box.w / width, box.h / height);
  return { w: width * by, h: height * by };
}

function sizeOf(look: Look): { w: number; h: number } {
  const [, , width, height] = drawPicture(look).viewBox.split(" ").map(Number);
  return fit(
    width,
    height,
    FITS[look.draw] ?? {
      w: Number.POSITIVE_INFINITY,
      h: Math.min(height * CLOTHES_SCALE, LONGEST),
    },
  );
}

const drawObject = (drawing: ObjectDrawing): ThingArt => ({
  picture: <ObjectPicture drawing={drawing} className="size-full" />,
  w: drawing.w,
  h: drawing.h,
  isSmall: true,
  alike: drawing.image.src ?? String(drawing.image),
});

const iconOf = (Icon: LucideIcon): ThingArt => ({
  picture: (
    <span className="grid size-full place-items-center rounded-[22%] bg-(--thing-card,transparent)">
      <Icon className="size-3/5" strokeWidth={1.6} aria-hidden />
    </span>
  ),
  w: 46,
  h: 46,
  isSmall: true,
  alike: Icon.displayName ?? "icon",
  isIcon: true,
});

/**
 * The picture of one thing on the list: a small object, the garment as it is
 * described, or the thing's icon on a card where there is no drawing yet.
 */
export function artFor(
  item: Pick<PackingItem, "name" | "category" | "look"> &
    Parameters<typeof slotFor>[0],
): ThingArt {
  const what = whatItIs(item);
  if (isSomethingElse(what)) return iconOf(PACKING_CATEGORIES.other.icon);
  const named = objectNamed(what);
  if (named) return drawObject(named);

  // A trash bag is no purse: what the list doesn't know looks like nothing in
  // particular, until someone says what it is.
  const isUnknown = item.category === "other" && !item.slot && !item.look;
  if (isUnknown) return iconOf(iconFor(what, PACKING_CATEGORIES.other.icon));

  const look = lookWith(item.name, slotFor(item), item.look);
  const flat = garmentShapeFor(what);
  // Clothes the figure has no drawing for (a swimsuit, pajamas) come out as a
  // plain top there, so the flat drawing or the thing's own icon says more.
  const isGuess =
    look?.draw === "top" &&
    (flat
      ? !TOPS.has(flat)
      : slotByName(what) !== "top" && iconFor(what, Package) !== Package);
  if (look && !isGuess) {
    return {
      picture: <LookPicture look={look} className="size-full" />,
      ...sizeOf(look),
      hasLook: true,
    };
  }
  if (flat) {
    return {
      picture: (
        <GarmentPicture
          shape={flat}
          color={look?.colorKnown ? look.color : undefined}
          className="size-full"
        />
      ),
      w: 76,
      h: 76,
    };
  }

  const usual = objectOf(item.category);
  if (usual) return drawObject(usual);

  // Gear is anything from an ice scraper to a tent, and no backpack.
  const kind = item.category === "gear" ? "other" : item.category;
  return iconOf(iconFor(what, PACKING_CATEGORIES[kind].icon));
}
