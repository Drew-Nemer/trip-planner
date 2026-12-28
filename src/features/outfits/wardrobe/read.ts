import "server-only";
import { listActivities } from "@/features/itinerary/queries";
import { listPackingItems } from "@/features/packing/queries";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import type { Activity, PackingItem, Person, Trip } from "@/lib/database.types";
import { eachDay } from "@/lib/dates";
import { buildOutfitViews, getOutfitLinks, type OutfitView } from "../queries";
import { type Shelf, shelvesFor } from "./shelves";

/** Everything the wardrobe draws, for one person at a time. */
export type WardrobeProps = {
  spaceKey: string;
  trip: Trip;
  people: Person[];
  /** Whose it is: null when the household has not added any people. */
  person: Person | null;
  /** The one day that fills it, or null for every day. */
  day: string | null;
  days: string[];
  activities: Activity[];
  packingItems: PackingItem[];
  outfits: OutfitView[];
  shelves: Shelf[];
  /** The look in the dressing room next to it, when they stand together. */
  dressing?: string;
};

/**
 * Reads the wardrobe an address points at. Without a name in it, it is the
 * first person who has looks here: not every traveller plans what they wear.
 */
export async function readWardrobe(
  { spaceKey, tripId }: { spaceKey: string; tripId: string },
  search: { who?: string; day?: string },
): Promise<WardrobeProps> {
  const [trip, links, packingItems, activities, people] = await Promise.all([
    getTrip(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    listPeople(spaceKey),
  ]);
  const outfits = buildOutfitViews(links, packingItems, activities);
  const days = eachDay(trip.start_date, trip.end_date);
  const person =
    people.find(({ id }) => id === search.who) ??
    people.find(({ id }) => outfits.some((look) => look.person_id === id)) ??
    people[0] ??
    null;
  return {
    spaceKey,
    trip,
    people,
    person,
    day: days.find((day) => day === search.day) ?? null,
    days,
    activities,
    packingItems,
    outfits,
    shelves: shelvesFor({ days, outfits, activities, person, people }),
  };
}
