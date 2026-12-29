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
import book from "./pictures/thing-book.webp";
import bracelet from "./pictures/thing-bracelet.webp";
import brush from "./pictures/thing-brush.webp";
import camera from "./pictures/thing-camera.webp";
import charger from "./pictures/thing-charger.webp";
import deodorant from "./pictures/thing-deodorant.webp";
import dryer from "./pictures/thing-dryer.webp";
import earrings from "./pictures/thing-earrings.webp";
import hairbrush from "./pictures/thing-hairbrush.webp";
import headphones from "./pictures/thing-headphones.webp";
import key from "./pictures/thing-key.webp";
import laptop from "./pictures/thing-laptop.webp";
import lipstick from "./pictures/thing-lipstick.webp";
import lotion from "./pictures/thing-lotion.webp";
import makeup from "./pictures/thing-makeup.webp";
import mug from "./pictures/thing-mug.webp";
import passport from "./pictures/thing-passport.webp";
import pearls from "./pictures/thing-pearls.webp";
import pills from "./pictures/thing-pills.webp";
import razor from "./pictures/thing-razor.webp";
import ring from "./pictures/thing-ring.webp";
import snacks from "./pictures/thing-snacks.webp";
import studs from "./pictures/thing-studs.webp";
import sunscreen from "./pictures/thing-sunscreen.webp";
import toothpaste from "./pictures/thing-toothpaste.webp";
import towel from "./pictures/thing-towel.webp";
import wallet from "./pictures/thing-wallet.webp";
import watch from "./pictures/thing-watch.webp";
import waterBottle from "./pictures/thing-water-bottle.webp";

/** A thing's picture, and how big it lies in an open bag on a phone. */
export type ThingArt = {
  /** Fills whatever holds it and keeps its own shape. */
  picture: ReactNode;
  w: number;
  h: number;
  /** Only an icon, for want of a drawing. */
  isIcon?: true;
};

/**
 * Things that are drawn as objects, by the words in their name. The first
 * that fits is used, so "watch charger" is a charger and "sun lotion" is not
 * the bottle from the bathroom.
 */
const OBJECTS: [RegExp, StaticImageData, { w: number; h: number }][] = [
  [
    /charg(er|ing)|\b(cable|cord|power bank|(plug|power|travel) adapter)s?\b/,
    charger,
    { w: 62, h: 53 },
  ],
  [/tooth ?paste/, toothpaste, { w: 62, h: 33 }],
  [/tooth ?brush/, brush, { w: 52, h: 48 }],
  [/camera|gopro/, camera, { w: 64, h: 47 }],
  [/(hair|blow) ?-?dryer/, dryer, { w: 62, h: 50 }],
  [/\bkeys?\b/, key, { w: 50, h: 42 }],
  [
    /medic|\bmeds\b|\bpills?\b|vitamin|supplement|prescription|ibuprofen|advil|tylenol|allerg|melatonin|birth control|antacid/,
    pills,
    { w: 46, h: 51 },
  ],
  [/sun ?(screen|block|cream|lotion)|\bspf\b/, sunscreen, { w: 48, h: 47 }],
  [/hair ?-?brush|\bcombs?\b/, hairbrush, { w: 52, h: 58 }],
  [/deodorant|antiperspirant/, deodorant, { w: 48, h: 48 }],
  [
    /lipstick|\blip (balm|gloss|liner|stain)|chapstick/,
    lipstick,
    { w: 50, h: 46 },
  ],
  [
    /make ?-?up|mascara|foundation|concealer|eye ?(shadow|liner)|blush\b|bronzer|highlighter/,
    makeup,
    { w: 50, h: 58 },
  ],
  [/\brazors?\b|\bshavers?\b/, razor, { w: 46, h: 51 }],
  [
    /lotion|moisturi[sz]er|shampoo|conditioner|(body|face) ?wash|shower gel|cleanser|hand (cream|soap)|\bsoap\b/,
    lotion,
    { w: 48, h: 51 },
  ],
  [/\btowels?\b/, towel, { w: 72, h: 58 }],
  [/\bpassports?\b/, passport, { w: 54, h: 52 }],
  [/\bwallet\b/, wallet, { w: 60, h: 43 }],
  [
    /head ?phones?|ear ?(phones?|buds?|pods?)|air ?pods?/,
    headphones,
    { w: 66, h: 40 },
  ],
  [/laptop|macbook|\bcomputer\b/, laptop, { w: 84, h: 76 }],
  [/\bwatch(es)?\b/, watch, { w: 46, h: 53 }],
  [/\bpearls\b/, pearls, { w: 54, h: 38 }],
  [/\bstuds?\b|pearl earrings?/, studs, { w: 44, h: 22 }],
  [/\bearrings?\b/, earrings, { w: 52, h: 34 }],
  [/\bbracelets?\b|\bbangles?\b/, bracelet, { w: 50, h: 44 }],
  [/\brings?\b(?! light)/, ring, { w: 34, h: 31 }],
  [/water ?bottle|thermos|tumbler|\bflask\b/, waterBottle, { w: 50, h: 57 }],
  [/\bmugs?\b|\b(tea|coffee) ?cups?\b/, mug, { w: 58, h: 48 }],
  [
    /\bsnacks?\b|granola|trail mix|\bchips\b|\bcand(y|ies)\b|\bchocolates?\b|\bcookies?\b|\bsweets\b/,
    snacks,
    { w: 52, h: 52 },
  ],
  [/\b(books?|novel|journal|notebook)\b/, book, { w: 58, h: 54 }],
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

  const look = lookWith(item.name, slotFor(item), item.look);
  const flat = garmentShapeFor(item.name);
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
    isIcon: true,
  };
}
