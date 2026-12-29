import type { StaticImageData } from "next/image";
import type { BagColor } from "@/features/packing/bags";
import openBlack from "./pictures/bag-open-black.webp";
import openBlue from "./pictures/bag-open-blue.webp";
import openBrown from "./pictures/bag-open-brown.webp";
import openGrey from "./pictures/bag-open-grey.webp";
import openLeather from "./pictures/bag-open-leather.webp";
import openOlive from "./pictures/bag-open-olive.webp";
import openPlum from "./pictures/bag-open-plum.webp";
import openRose from "./pictures/bag-open-rose.webp";
import openTeal from "./pictures/bag-open-teal.webp";
import shutBlack from "./pictures/bag-shut-black.webp";
import shutBlue from "./pictures/bag-shut-blue.webp";
import shutBrown from "./pictures/bag-shut-brown.webp";
import shutGrey from "./pictures/bag-shut-grey.webp";
import shutLeather from "./pictures/bag-shut-leather.webp";
import shutOlive from "./pictures/bag-shut-olive.webp";
import shutPlum from "./pictures/bag-shut-plum.webp";
import shutRose from "./pictures/bag-shut-rose.webp";
import shutTeal from "./pictures/bag-shut-teal.webp";
import trayBlack from "./pictures/bag-tray-black.webp";
import trayBlue from "./pictures/bag-tray-blue.webp";
import trayBrown from "./pictures/bag-tray-brown.webp";
import trayGrey from "./pictures/bag-tray-grey.webp";
import trayLeather from "./pictures/bag-tray-leather.webp";
import trayOlive from "./pictures/bag-tray-olive.webp";
import trayPlum from "./pictures/bag-tray-plum.webp";
import trayRose from "./pictures/bag-tray-rose.webp";
import trayTeal from "./pictures/bag-tray-teal.webp";

// Our own drawings, made with the design thread's scene, in each color a bag
// can have and in leather for a plain one. Imported rather than put in
// `public/`, so the app keeps them for when there is no signal.

type Case = {
  /** On the rug, open and shut. */
  open: StaticImageData;
  shut: StaticImageData;
  /** Seen from close by, to put things in. */
  tray: StaticImageData;
};

const CASES: Record<BagColor | "leather", Case> = {
  leather: { open: openLeather, shut: shutLeather, tray: trayLeather },
  black: { open: openBlack, shut: shutBlack, tray: trayBlack },
  grey: { open: openGrey, shut: shutGrey, tray: trayGrey },
  blue: { open: openBlue, shut: shutBlue, tray: trayBlue },
  teal: { open: openTeal, shut: shutTeal, tray: trayTeal },
  olive: { open: openOlive, shut: shutOlive, tray: trayOlive },
  brown: { open: openBrown, shut: shutBrown, tray: trayBrown },
  rose: { open: openRose, shut: shutRose, tray: trayRose },
  plum: { open: openPlum, shut: shutPlum, tray: trayPlum },
};

export const smallCase = (color: string | null | undefined): Case =>
  CASES[color as BagColor] ?? CASES.leather;
