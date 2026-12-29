import { lookFor } from "@/features/outfits/croquis/croquis";

/** Plain clothes, so the figure's shape and hair are what you look at. */
export const PLAIN_CLOTHES = [
  lookFor("white tee", "top"),
  lookFor("blue jeans", "bottom"),
].filter((look) => look !== null);
