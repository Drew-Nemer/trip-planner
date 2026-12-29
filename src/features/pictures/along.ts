import type { StaticImageData } from "next/image";
import type { BagKind } from "@/features/packing/bags";
import type { PetKind } from "@/lib/database.types";
import backpack from "./standing/backpack.webp";
import bird from "./standing/bird.webp";
import carryOn from "./standing/carryon.webp";
import cat from "./standing/cat.webp";
import dog from "./standing/dog.webp";
import duffel from "./standing/duffel.webp";
import fish from "./standing/fish.webp";
import garment from "./standing/garment-bag.webp";
import hamster from "./standing/hamster.webp";
import handbag from "./standing/handbag.webp";
import basket from "./standing/pet-basket.webp";
import rabbit from "./standing/rabbit.webp";
import suitcase from "./standing/suitcase.webp";
import toiletry from "./standing/toiletry.webp";
import tote from "./standing/tote.webp";
import turtle from "./standing/turtle.webp";

// What can stand beside someone, its foot on the lower edge of the picture.
// The small bags that go inside another one don't stand there.

export const BAG_PICTURES = {
  suitcase,
  carry_on: carryOn,
  backpack,
  duffel,
  tote,
  handbag,
  toiletry,
  garment,
} satisfies Partial<Record<BagKind, StaticImageData>>;

export const isPictured = (kind: BagKind): kind is keyof typeof BAG_PICTURES =>
  kind in BAG_PICTURES;

/** An animal of a kind not listed is shown by its basket. */
export const PET_PICTURES: Record<PetKind, StaticImageData> = {
  cat,
  dog,
  rabbit,
  small: hamster,
  bird,
  fish,
  reptile: turtle,
  other: basket,
};
