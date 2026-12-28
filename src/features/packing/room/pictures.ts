import type { StaticImageData } from "next/image";
import type { BagColor } from "../bags";
import bed from "./pictures/bed.webp";
import tallBlack from "./pictures/case-tall-black.webp";
import tallBlue from "./pictures/case-tall-blue.webp";
import tallBrown from "./pictures/case-tall-brown.webp";
import tallGrey from "./pictures/case-tall-grey.webp";
import tallLeather from "./pictures/case-tall-leather.webp";
import tallOlive from "./pictures/case-tall-olive.webp";
import tallPlum from "./pictures/case-tall-plum.webp";
import tallRose from "./pictures/case-tall-rose.webp";
import tallTeal from "./pictures/case-tall-teal.webp";
import wideBlack from "./pictures/case-wide-black.webp";
import wideBlue from "./pictures/case-wide-blue.webp";
import wideBrown from "./pictures/case-wide-brown.webp";
import wideGrey from "./pictures/case-wide-grey.webp";
import wideLeather from "./pictures/case-wide-leather.webp";
import wideOlive from "./pictures/case-wide-olive.webp";
import widePlum from "./pictures/case-wide-plum.webp";
import wideRose from "./pictures/case-wide-rose.webp";
import wideTeal from "./pictures/case-wide-teal.webp";
import roomTall from "./pictures/room-tall.webp";
import roomWide from "./pictures/room-wide.webp";

// Our own drawings, made with the design thread's scene. They are imported
// rather than put in `public/`, because the app keeps a copy of imported files
// for when there is no signal.

/** The window and the quilt: behind an open bag, and behind all the bags. */
export const ROOM = { tall: roomTall, wide: roomWide, bed } as const;

type Case = { tall: StaticImageData; wide: StaticImageData };

/** The open case in each color a bag can have, and in leather for a plain one. */
const CASES: Record<BagColor | "leather", Case> = {
  leather: { tall: tallLeather, wide: wideLeather },
  black: { tall: tallBlack, wide: wideBlack },
  grey: { tall: tallGrey, wide: wideGrey },
  blue: { tall: tallBlue, wide: wideBlue },
  teal: { tall: tallTeal, wide: wideTeal },
  olive: { tall: tallOlive, wide: wideOlive },
  brown: { tall: tallBrown, wide: wideBrown },
  rose: { tall: tallRose, wide: wideRose },
  plum: { tall: tallPlum, wide: widePlum },
};

export function openCase(color: string | null): Case {
  return CASES[color as BagColor] ?? CASES.leather;
}
