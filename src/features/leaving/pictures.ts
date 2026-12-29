import type { StaticImageData } from "next/image";
import type { BagKind } from "@/features/packing/bags";
import backpack from "./pictures/bag-backpack.webp";
import carryOn from "./pictures/bag-carryon.webp";
import duffel from "./pictures/bag-duffel.webp";
import handbag from "./pictures/bag-handbag.webp";
import suitcase from "./pictures/bag-suitcase.webp";
import bathroomOff from "./pictures/bathroom-off.webp";
import bathroomOn from "./pictures/bathroom-on.webp";
import bedOff from "./pictures/bed-off.webp";
import bedOn from "./pictures/bed-on.webp";
import closetOff from "./pictures/closet-off.webp";
import closetOn from "./pictures/closet-on.webp";
import fridgeOff from "./pictures/fridge-off.webp";
import fridgeOn from "./pictures/fridge-on.webp";
import plugOff from "./pictures/plug-off.webp";
import plugOn from "./pictures/plug-on.webp";
import safeOff from "./pictures/safe-off.webp";
import safeOn from "./pictures/safe-on.webp";
import type { Place } from "./places";

// Our own drawings, imported so the copy kept for no signal has them too.

/** Each room with its light on, and with it off. */
export const ROOMS: Record<
  Place,
  { on: StaticImageData; off: StaticImageData }
> = {
  plug: { on: plugOn, off: plugOff },
  bathroom: { on: bathroomOn, off: bathroomOff },
  bed: { on: bedOn, off: bedOff },
  closet: { on: closetOn, off: closetOff },
  safe: { on: safeOn, off: safeOff },
  fridge: { on: fridgeOn, off: fridgeOff },
};

/** A closed bag, and how tall it stands beside the others. */
type Standing = { image: StaticImageData; tall: number };

const BAGS: Partial<Record<BagKind, Standing>> = {
  carry_on: { image: carryOn, tall: 1.25 },
  backpack: { image: backpack, tall: 0.9 },
  duffel: { image: duffel, tall: 0.72 },
  tote: { image: handbag, tall: 0.8 },
  handbag: { image: handbag, tall: 0.62 },
  toiletry: { image: duffel, tall: 0.46 },
};

export const standingBag = (kind: string): Standing =>
  BAGS[kind.replace("-", "_") as BagKind] ?? { image: suitcase, tall: 0.94 };
