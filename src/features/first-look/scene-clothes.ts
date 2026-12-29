import type { StaticImageData } from "next/image";
import { type Look, lookFor } from "@/features/outfits/croquis/croquis";
import beachHut from "@/features/pictures/buildings/beach.webp";
import hotel from "@/features/pictures/buildings/hotel.webp";
import house from "@/features/pictures/buildings/house.webp";
import snowyHouse from "@/features/pictures/buildings/house-snow.webp";
import lodge from "@/features/pictures/buildings/lodge.webp";
import type { Scene } from "@/features/pictures/scenery";
import { PLAIN_CLOTHES } from "@/features/spaces/plain-clothes";

type Slot = Parameters<typeof lookFor>[1];
const wear = (...pieces: [string, Slot][]): Look[] =>
  pieces.flatMap(([name, slot]) => lookFor(name, slot) ?? []);

const SNOW = wear(
  ["black turtleneck", "top"],
  ["black ski pants", "bottom"],
  ["red puffer jacket", "layer"],
  ["grey beanie", "accessory"],
  ["white snow boots", "shoes"],
);
const CITY = wear(
  ["black turtleneck", "top"],
  ["blue jeans", "bottom"],
  ["camel coat", "layer"],
  ["black ankle boots", "shoes"],
);
const BEACH = wear(
  ["white linen shirt", "top"],
  ["tan shorts", "bottom"],
  ["black sunglasses", "accessory"],
  ["tan sandals", "shoes"],
);
const OUTDOORS = wear(
  ["white tee", "top"],
  ["blue jeans", "bottom"],
  ["olive jacket", "layer"],
  ["brown hiking boots", "shoes"],
);

type Dressed = { looks: Look[]; house: StaticImageData | null };

/**
 * What someone wears in a scene until they have picked something themselves,
 * and the house they would stay in there. Nowhere yet, it is plain clothes
 * and open country.
 */
export function dressedFor(scene: Scene): Dressed {
  switch (scene) {
    case "snowy-mountains":
    case "snowy-forest":
    case "snowy-city":
      return { looks: SNOW, house: snowyHouse };
    case "beach":
      return { looks: BEACH, house: beachHut };
    case "desert":
      return { looks: BEACH, house };
    case "mountains":
    case "forest":
    case "lake":
      return { looks: OUTDOORS, house: lodge };
    case "countryside":
      return { looks: PLAIN_CLOTHES, house: null };
    default:
      return { looks: CITY, house: hotel };
  }
}
