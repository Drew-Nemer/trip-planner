import "server-only";
import { cache } from "react";
import { getSpace } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import type { Pet } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { layOutPetCare, type PetOnTrip, petsStanding } from "./care";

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
      client
        .from("pet_items")
        .select("*")
        .order("created_at")
        .order("name")
        .then(unwrap),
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

/**
 * True once the household has a pet and has not switched pets off. The menus
 * offer Pets only then.
 */
export const petsInUse = cache(async (spaceKey: string): Promise<boolean> => {
  const [space, pets] = await Promise.all([
    getSpace(spaceKey),
    listPets(spaceKey),
  ]);
  return space.pets_on && pets.length > 0;
});

/**
 * The pets to show on a trip's other pages. Empty while pets are switched
 * off for the household or left out of this trip, so those pages say nothing
 * about them.
 */
export const getShownPetCare = cache(
  async (spaceKey: string, tripId: string): Promise<PetOnTrip[]> => {
    const [space, trip] = await Promise.all([
      getSpace(spaceKey),
      getTrip(spaceKey, tripId),
    ]);
    return petsStanding(space, trip) === "on"
      ? getPetCare(spaceKey, tripId)
      : [];
  },
);
