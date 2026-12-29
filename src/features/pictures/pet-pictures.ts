import type { StaticImageData } from "next/image";
import type { PetKind } from "@/lib/database.types";
import bird from "./pets/bird.webp";
import cat from "./pets/cat.webp";
import dog from "./pets/dog.webp";
import fish from "./pets/fish.webp";
import other from "./pets/other.webp";
import rabbit from "./pets/rabbit.webp";
import reptile from "./pets/reptile.webp";
import small from "./pets/small.webp";

/** One animal of each kind, standing up, from the same set as the path's. */
export const PET_PICTURES: Record<PetKind, StaticImageData> = {
  cat,
  dog,
  rabbit,
  small,
  bird,
  fish,
  reptile,
  other,
};
