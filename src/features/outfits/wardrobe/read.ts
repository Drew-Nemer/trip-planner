import "server-only";
import { listActivities } from "@/features/itinerary/queries";
import { listPackingItems } from "@/features/packing/queries";
import { getMe } from "@/features/spaces/me";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import type { Stamp } from "@/lib/clock";
import type { Activity, PackingItem, Person, Trip } from "@/lib/database.types";
import { eachDay } from "@/lib/dates";
import { visitorNow } from "@/lib/visitor-clock";
import { minutesOf } from "../place";
import { buildOutfitViews, getOutfitLinks, type OutfitView } from "../queries";
import { nextLook, type Shelf, shelvesFor } from "./shelves";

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
  /** The look that is on the stage, being dressed. */
  dressing: string | null;
  /** The day to open on when nothing else says: today, during the trip. */
  today: string | null;
  /** Everyone's next look: the one a stage opens with. */
  next: Map<string | null, OutfitView>;
};

const momentOf = (now: Stamp) => ({
  today: now.slice(0, 10),
  minutes: minutesOf(now.slice(11)),
});

/**
 * Reads the wardrobe an address points at. Without a name in it, it is that
 * of whoever uses this device. When nobody has said who that is, it is the
 * first person who has looks here: not every traveller plans what they wear.
 */
export async function readWardrobe(
  { spaceKey, tripId }: { spaceKey: string; tripId: string },
  search: { look?: string; who?: string; day?: string; at?: string },
): Promise<WardrobeProps> {
  const [trip, links, packingItems, activities, people, me] = await Promise.all(
    [
      getTrip(spaceKey, tripId),
      getOutfitLinks(spaceKey, tripId),
      listPackingItems(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      listPeople(spaceKey),
      getMe(spaceKey),
    ],
  );
  const outfits = buildOutfitViews(links, packingItems, activities);
  const days = eachDay(trip.start_date, trip.end_date);
  const dressing = outfits.find(({ id }) => id === search.look) ?? null;
  // A look on the stage hangs in the wardrobe of whoever wears it.
  const who = dressing?.person_id ?? search.who;
  const person =
    people.find(({ id }) => id === who) ??
    me ??
    people.find(({ id }) => outfits.some((look) => look.person_id === id)) ??
    people[0] ??
    null;
  const shelves = (whose: Person | null) =>
    shelvesFor({
      ...{ days, outfits, activities, people },
      person: whose,
      dressing: dressing?.id,
    });
  const stamp = await visitorNow();
  const clock = stamp ? momentOf(stamp) : null;
  // Coming from another day of the trip, "next" is counted from that day on.
  const now =
    search.at && days.includes(search.at) && search.at !== clock?.today
      ? { today: search.at, minutes: 0 }
      : clock;
  const next = new Map<string | null, OutfitView>();
  for (const one of people.length > 0 ? people : [null]) {
    const look = nextLook(shelves(one), now);
    if (look) next.set(one?.id ?? null, look);
  }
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
    shelves: shelves(person),
    dressing: dressing?.id ?? null,
    today: days.find((day) => day === clock?.today) ?? null,
    next,
  };
}
