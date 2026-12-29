import type { StaticImageData } from "next/image";
import type { Bag } from "@/lib/database.types";
import {
  type BagColor,
  type BagKind,
  type ORGANIZERS,
  readKind,
} from "../bags";
import jewelBlack from "./pictures/open-jewel-black.webp";
import jewelBlue from "./pictures/open-jewel-blue.webp";
import jewelBrown from "./pictures/open-jewel-brown.webp";
import jewelGrey from "./pictures/open-jewel-grey.webp";
import jewelOlive from "./pictures/open-jewel-olive.webp";
import jewelPlain from "./pictures/open-jewel-plain.webp";
import jewelPlum from "./pictures/open-jewel-plum.webp";
import jewelRose from "./pictures/open-jewel-rose.webp";
import jewelTeal from "./pictures/open-jewel-teal.webp";
import shoeBackBlack from "./pictures/open-shoeback-black.webp";
import shoeBackBlue from "./pictures/open-shoeback-blue.webp";
import shoeBackBrown from "./pictures/open-shoeback-brown.webp";
import shoeBackGrey from "./pictures/open-shoeback-grey.webp";
import shoeBackOlive from "./pictures/open-shoeback-olive.webp";
import shoeBackPlain from "./pictures/open-shoeback-plain.webp";
import shoeBackPlum from "./pictures/open-shoeback-plum.webp";
import shoeBackRose from "./pictures/open-shoeback-rose.webp";
import shoeBackTeal from "./pictures/open-shoeback-teal.webp";
import shoeFrontBlack from "./pictures/open-shoefront-black.webp";
import shoeFrontBlue from "./pictures/open-shoefront-blue.webp";
import shoeFrontBrown from "./pictures/open-shoefront-brown.webp";
import shoeFrontGrey from "./pictures/open-shoefront-grey.webp";
import shoeFrontOlive from "./pictures/open-shoefront-olive.webp";
import shoeFrontPlain from "./pictures/open-shoefront-plain.webp";
import shoeFrontPlum from "./pictures/open-shoefront-plum.webp";
import shoeFrontRose from "./pictures/open-shoefront-rose.webp";
import shoeFrontTeal from "./pictures/open-shoefront-teal.webp";
import trayBlack from "./pictures/open-tray-black.webp";
import trayBlue from "./pictures/open-tray-blue.webp";
import trayBrown from "./pictures/open-tray-brown.webp";
import trayGrey from "./pictures/open-tray-grey.webp";
import trayOlive from "./pictures/open-tray-olive.webp";
import trayPlain from "./pictures/open-tray-plain.webp";
import trayPlum from "./pictures/open-tray-plum.webp";
import trayRose from "./pictures/open-tray-rose.webp";
import trayTeal from "./pictures/open-tray-teal.webp";
import zipBack from "./pictures/open-zip-back.webp";
import zipFront from "./pictures/open-zip-front.webp";
import type { Floor } from "./piles";

// Our own drawings, made with the design thread's scene, like the open case.

type InColors = Record<BagColor | "plain", StaticImageData>;

const TRAY: InColors = {
  plain: trayPlain,
  black: trayBlack,
  grey: trayGrey,
  blue: trayBlue,
  teal: trayTeal,
  olive: trayOlive,
  brown: trayBrown,
  rose: trayRose,
  plum: trayPlum,
};
const JEWEL: InColors = {
  plain: jewelPlain,
  black: jewelBlack,
  grey: jewelGrey,
  blue: jewelBlue,
  teal: jewelTeal,
  olive: jewelOlive,
  brown: jewelBrown,
  rose: jewelRose,
  plum: jewelPlum,
};
const SHOE_BACK: InColors = {
  plain: shoeBackPlain,
  black: shoeBackBlack,
  grey: shoeBackGrey,
  blue: shoeBackBlue,
  teal: shoeBackTeal,
  olive: shoeBackOlive,
  brown: shoeBackBrown,
  rose: shoeBackRose,
  plum: shoeBackPlum,
};
const SHOE_FRONT: InColors = {
  plain: shoeFrontPlain,
  black: shoeFrontBlack,
  grey: shoeFrontGrey,
  blue: shoeFrontBlue,
  teal: shoeFrontTeal,
  olive: shoeFrontOlive,
  brown: shoeFrontBrown,
  rose: shoeFrontRose,
  plum: shoeFrontPlum,
};

/** What a bag without a color looks like closed, for it to open in. */
const UNCOLORED: Partial<Record<BagKind, BagColor>> = {
  toiletry: "olive",
  cube: "blue",
};

/** A small bag opened, 390 by 440 pixels of its drawing. */
type Drawing = {
  back: InColors | StaticImageData;
  /** What the things in it lie behind. */
  front?: InColors | StaticImageData;
  /** Where the bag itself is: a tap beside it closes it. */
  body: Box;
  /** Where things lie in it. */
  inside: Box;
};
type Box = { x: number; y: number; w: number; h: number };

const LIDDED: Drawing = {
  back: TRAY,
  body: { x: 19, y: 36, w: 351, h: 365 },
  inside: { x: 42, y: 180, w: 304, h: 172 },
};
const DRAWINGS: Record<(typeof ORGANIZERS)[number], Drawing> = {
  toiletry: LIDDED,
  cube: LIDDED,
  pouch: LIDDED,
  jewelry: {
    back: JEWEL,
    body: { x: 27, y: 31, w: 335, h: 353 },
    inside: { x: 48, y: 176, w: 294, h: 164 },
  },
  shoe_bag: {
    back: SHOE_BACK,
    front: SHOE_FRONT,
    body: { x: 37, y: 137, w: 315, h: 244 },
    inside: { x: 62, y: 122, w: 262, h: 150 },
  },
  zip_bag: {
    back: zipBack,
    front: zipFront,
    body: { x: 24, y: 159, w: 342, h: 220 },
    inside: { x: 44, y: 208, w: 304, h: 150 },
  },
};

/** An opened small bag in its own color, or null for one that packs bags. */
export function openSmall(bag: Pick<Bag, "kind" | "color">) {
  const kind: BagKind = readKind(bag.kind);
  if (!(kind in DRAWINGS)) return null;
  const { back, front, body, inside } = DRAWINGS[kind as keyof typeof DRAWINGS];
  const inColor = (one: InColors | StaticImageData) =>
    "src" in one
      ? one
      : (one[bag.color as BagColor] ?? one[UNCOLORED[kind] ?? "plain"]);
  const floor: Floor = {
    width: inside.w,
    height: inside.h,
    scale: 1.3,
    piles: 4,
    organizers: 1,
  };
  return {
    back: inColor(back),
    front: front && inColor(front),
    body,
    inside,
    floor,
  };
}
