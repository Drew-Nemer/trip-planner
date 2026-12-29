import type { StaticImageData } from "next/image";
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
