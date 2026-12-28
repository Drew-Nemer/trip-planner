import { Package } from "lucide-react";
import type { StaticImageData } from "next/image";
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
import brush from "./pictures/thing-brush.webp";
import camera from "./pictures/thing-camera.webp";
import dryer from "./pictures/thing-dryer.webp";
import key from "./pictures/thing-key.webp";
import pills from "./pictures/thing-pills.webp";

/** A thing's picture, and how big it lies in an open bag on a phone. */
export type ThingArt = {
  /** Fills whatever holds it and keeps its own shape. */
  picture: ReactNode;
  w: number;
  h: number;
};

/** Things that are drawn as objects. More are added as they are drawn. */
const OBJECTS: [RegExp, StaticImageData, { w: number; h: number }][] = [
  [/tooth ?(brush|paste)/, brush, { w: 52, h: 48 }],
  [/camera|gopro/, camera, { w: 64, h: 47 }],
  [/(hair|blow) ?-?dryer/, dryer, { w: 62, h: 50 }],
  [/\bkeys?\b/, key, { w: 50, h: 42 }],
  [
    /medic|\bmeds\b|\bpills?\b|vitamin|supplement|prescription|ibuprofen|advil|tylenol|allerg|melatonin|birth control|antacid/,
    pills,
    { w: 46, h: 51 },
  ],
];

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

/** Drawn as they are worn, these would be a few dots in a bag. */
const TINY = /\b(earrings?|studs?|rings?)\b/;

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

/**
 * The picture of one thing on the list: a small object, the garment as it is
 * described, or the thing's icon on a card where there is no drawing yet.
 */
export function artFor(
  item: Pick<PackingItem, "name" | "category" | "look"> &
    Parameters<typeof slotFor>[0],
): ThingArt {
  const name = item.name.toLowerCase();
  const object = OBJECTS.find(([words]) => words.test(name));
  if (object) {
    const [, image, size] = object;
    return {
      picture: (
        // biome-ignore lint/performance/noImgElement: small drawings that ship with the app
        <img
          src={image.src}
          alt=""
          width={image.width}
          height={image.height}
          draggable={false}
          className="size-full object-contain"
        />
      ),
      ...size,
    };
  }

  const look = TINY.test(name)
    ? null
    : lookWith(item.name, slotFor(item), item.look);
  const flat = TINY.test(name) ? null : garmentShapeFor(item.name);
  // Clothes the figure has no drawing for (a swimsuit, pajamas) come out as a
  // plain top there, so the flat drawing or the thing's own icon says more.
  const isGuess =
    look?.draw === "top" &&
    (flat
      ? !TOPS.has(flat)
      : slotByName(item.name) !== "top" &&
        iconFor(item.name, Package) !== Package);
  if (look && !isGuess) {
    return {
      picture: <LookPicture look={look} className="size-full" />,
      ...sizeOf(look),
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

  const Icon = iconFor(item.name, PACKING_CATEGORIES[item.category].icon);
  return {
    picture: (
      <span className="grid size-full place-items-center rounded-[22%] bg-(--thing-card,transparent)">
        <Icon className="size-3/5" strokeWidth={1.6} aria-hidden />
      </span>
    ),
    w: 46,
    h: 46,
  };
}
