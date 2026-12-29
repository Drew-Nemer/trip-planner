import {
  BAG_KIND_VALUES,
  BAG_KINDS,
  type BagKind,
} from "@/features/packing/bags";
import { PET_KIND_VALUES, PET_KINDS } from "@/features/pets/kinds";
import type { PetKind } from "@/lib/database.types";

export type UsualThings = {
  bags: BagKind[];
  pets: { kind: PetKind; name: string }[];
};

/** The field that holds the name of a tapped pet of one kind. */
export const petNameField = (kind: PetKind) => `pet_name_${kind}`;

/**
 * What was tapped under "What usually comes along". Anything that is not a
 * kind the app knows is left out, and a pet nobody named goes by its kind.
 */
export function usualThings(formData: FormData): UsualThings {
  const bags = new Set(formData.getAll("bag"));
  const pets = new Set(formData.getAll("pet"));
  return {
    bags: BAG_KIND_VALUES.filter((kind) => bags.has(kind)),
    pets: PET_KIND_VALUES.filter((kind) => pets.has(kind)).map((kind) => {
      const typed = formData.get(petNameField(kind));
      const name = typeof typed === "string" ? typed.trim() : "";
      return { kind, name: name || PET_KINDS[kind].label };
    }),
  };
}

/** What a bag is called when all that is known is its kind. */
export const bagNameFor = (kind: BagKind) => BAG_KINDS[kind].label;
