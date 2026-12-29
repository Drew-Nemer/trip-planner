import type { StaticImageData } from "next/image";
import type { Bag } from "@/lib/database.types";
import { type BagColor, type BagKind, readKind } from "../bags";
import bed from "./pictures/bed.webp";
import tallBlack from "./pictures/case-tall-black.webp";
import tallBlue from "./pictures/case-tall-blue.webp";
import tallBrown from "./pictures/case-tall-brown.webp";
import tallGrey from "./pictures/case-tall-grey.webp";
import tallLeather from "./pictures/case-tall-leather.webp";
import tallOlive from "./pictures/case-tall-olive.webp";
import tallPlain from "./pictures/case-tall-plain.webp";
import tallPlum from "./pictures/case-tall-plum.webp";
import tallRose from "./pictures/case-tall-rose.webp";
import tallTeal from "./pictures/case-tall-teal.webp";
import tallYellow from "./pictures/case-tall-yellow.webp";
import wideBlack from "./pictures/case-wide-black.webp";
import wideBlue from "./pictures/case-wide-blue.webp";
import wideBrown from "./pictures/case-wide-brown.webp";
import wideGrey from "./pictures/case-wide-grey.webp";
import wideLeather from "./pictures/case-wide-leather.webp";
import wideOlive from "./pictures/case-wide-olive.webp";
import widePlain from "./pictures/case-wide-plain.webp";
import widePlum from "./pictures/case-wide-plum.webp";
import wideRose from "./pictures/case-wide-rose.webp";
import wideTeal from "./pictures/case-wide-teal.webp";
import wideYellow from "./pictures/case-wide-yellow.webp";
import tallGarmentBlack from "./pictures/garment-tall-black.webp";
import tallGarmentBlue from "./pictures/garment-tall-blue.webp";
import tallGarmentBrown from "./pictures/garment-tall-brown.webp";
import tallGarmentGrey from "./pictures/garment-tall-grey.webp";
import tallGarmentOlive from "./pictures/garment-tall-olive.webp";
import tallGarmentPlum from "./pictures/garment-tall-plum.webp";
import tallGarmentRose from "./pictures/garment-tall-rose.webp";
import tallGarmentSlate from "./pictures/garment-tall-slate.webp";
import tallGarmentTeal from "./pictures/garment-tall-teal.webp";
import wideGarmentBlack from "./pictures/garment-wide-black.webp";
import wideGarmentBlue from "./pictures/garment-wide-blue.webp";
import wideGarmentBrown from "./pictures/garment-wide-brown.webp";
import wideGarmentGrey from "./pictures/garment-wide-grey.webp";
import wideGarmentOlive from "./pictures/garment-wide-olive.webp";
import wideGarmentPlum from "./pictures/garment-wide-plum.webp";
import wideGarmentRose from "./pictures/garment-wide-rose.webp";
import wideGarmentSlate from "./pictures/garment-wide-slate.webp";
import wideGarmentTeal from "./pictures/garment-wide-teal.webp";
import roomTall from "./pictures/room-tall.webp";
import roomWide from "./pictures/room-wide.webp";

// Our own drawings, made with the design thread's scene. They are imported
// rather than put in `public/`, because the app keeps a copy of imported files
// for when there is no signal.

/** The window and the quilt: behind an open bag, and behind all the bags. */
export const ROOM = { tall: roomTall, wide: roomWide, bed } as const;

type Case = { tall: StaticImageData; wide: StaticImageData };

/** The open case in each color a bag can have, and in three for a plain one. */
const CASES: Record<BagColor | "leather" | "yellow" | "plain", Case> = {
  leather: { tall: tallLeather, wide: wideLeather },
  yellow: { tall: tallYellow, wide: wideYellow },
  plain: { tall: tallPlain, wide: widePlain },
  black: { tall: tallBlack, wide: wideBlack },
  grey: { tall: tallGrey, wide: wideGrey },
  blue: { tall: tallBlue, wide: wideBlue },
  teal: { tall: tallTeal, wide: wideTeal },
  olive: { tall: tallOlive, wide: wideOlive },
  brown: { tall: tallBrown, wide: wideBrown },
  rose: { tall: tallRose, wide: wideRose },
  plum: { tall: tallPlum, wide: widePlum },
};
/** What each kind is made of without a color, so it opens as it stands. */
const UNCOLORED: Partial<Record<BagKind, keyof typeof CASES>> = {
  suitcase: "leather",
  carry_on: "yellow",
  tote: "leather",
  duffel: "olive",
  backpack: "blue",
  handbag: "rose",
};

/** The open garment bag. Without a color it is slate, as it hangs. */
const GARMENT_BAGS: Record<BagColor | "slate", Case> = {
  slate: { tall: tallGarmentSlate, wide: wideGarmentSlate },
  black: { tall: tallGarmentBlack, wide: wideGarmentBlack },
  grey: { tall: tallGarmentGrey, wide: wideGarmentGrey },
  blue: { tall: tallGarmentBlue, wide: wideGarmentBlue },
  teal: { tall: tallGarmentTeal, wide: wideGarmentTeal },
  olive: { tall: tallGarmentOlive, wide: wideGarmentOlive },
  brown: { tall: tallGarmentBrown, wide: wideGarmentBrown },
  rose: { tall: tallGarmentRose, wide: wideGarmentRose },
  plum: { tall: tallGarmentPlum, wide: wideGarmentPlum },
};

/** A bag opened, in its own color. */
export function openBag(bag: Pick<Bag, "kind" | "color">): Case {
  const kind = readKind(bag.kind);
  const color = bag.color as BagColor;
  return kind === "garment"
    ? (GARMENT_BAGS[color] ?? GARMENT_BAGS.slate)
    : (CASES[color] ?? CASES[UNCOLORED[kind] ?? "plain"]);
}
