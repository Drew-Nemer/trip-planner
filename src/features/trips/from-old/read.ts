import "server-only";
import { listActivities } from "@/features/itinerary/queries";
import { sortBags } from "@/features/packing/bags";
import { listBags, listPackingItems } from "@/features/packing/queries";
import { landsOf, sceneOfWhole } from "@/features/pictures/lands";
import { listPeople } from "@/features/spaces/queries";
import type { Activity, Stop, Trip } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import type { OldRows } from "./copy";
import { isPlaceToGoBack, type OldTrip, placeFrom } from "./what-came";

type OverTrip = Trip & {
  stops: Stop[];
  activities: Activity[];
  /** One is enough to know that there was a list. */
  packing_items: { id: string }[];
};

/**
 * The household's trips that are over and have something to bring along, the
 * latest first. Until the day is known no trip counts as over.
 */
export async function listOldTrips(
  spaceKey: string,
  today: string | null,
): Promise<OldTrip[]> {
  if (!today) return [];
  const trips = unwrap(
    await db(spaceKey)
      .from("trips")
      .select("*, stops(*), activities(*), packing_items(id)")
      .lt("end_date", today)
      .order("start_date", { ascending: false })
      .limit(1, { referencedTable: "packing_items" })
      .overrideTypes<OverTrip[], { merge: false }>(),
  );
  return trips
    .filter(
      ({ activities, packing_items }) =>
        packing_items.length > 0 || activities.some(isPlaceToGoBack),
    )
    .map(({ stops, activities, packing_items: _, ...trip }) => ({
      id: trip.id,
      name: trip.name,
      scene: sceneOfWhole(landsOf({ trip, stops, plans: activities })),
      place: placeFrom(trip.name, stops),
    }));
}

/** All that was on one old trip. It is only read, and stays as it is. */
export async function readOldTrip(
  spaceKey: string,
  tripId: string,
): Promise<OldRows & { people: Awaited<ReturnType<typeof listPeople>> }> {
  const [items, { onTrip }, plans, people] = await Promise.all([
    listPackingItems(spaceKey, tripId),
    listBags(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    listPeople(spaceKey),
  ]);
  return { items, bags: sortBags(onTrip, people), plans, people };
}
