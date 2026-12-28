import "server-only";
import { cache } from "react";
import type { Pet } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { layOutPetCare, type PetOnTrip } from "./care";

/** The household's pets, in the order they were added. */
export const listPets = cache(
  async (spaceKey: string): Promise<Pet[]> =>
    unwrap(await db(spaceKey).from("pets").select("*").order("created_at")),
);

/**
 * Each pet on one trip: who looks after it, its list, and what is ready.
 * Several parts of a page ask for this; it is read once per page.
 */
export const getPetCare = cache(
  async (spaceKey: string, tripId: string): Promise<PetOnTrip[]> => {
    const pets = await listPets(spaceKey);
    // Most households have no pets: one small read, then nothing more.
    if (pets.length === 0) return [];
    const client = db(spaceKey);
    const [items, tripPets, checks] = await Promise.all([
      client.from("pet_items").select("*").order("created_at").then(unwrap),
      client
        .from("trip_pets")
        .select("pet_id, care")
        .eq("trip_id", tripId)
        .then(unwrap),
      client
        .from("trip_pet_checks")
        .select("pet_item_id")
        .eq("trip_id", tripId)
        .then(unwrap),
    ]);
    return layOutPetCare(pets, items, tripPets, checks);
  },
);
