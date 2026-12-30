import { listActivities } from "@/features/itinerary/queries";
import { getOutfitLinks } from "@/features/outfits/queries";
import { forLeg, legOf } from "@/features/packing/leg";
import { besidesLooks } from "@/features/packing/looks";
import { listPackingItems } from "@/features/packing/queries";
import { getTrip } from "@/features/trips/queries";
import { visitorNow } from "@/lib/visitor-clock";
import { packLine } from "./lines";
import { NextLine } from "./next-line";

/** What comes after planning, for the top of a trip. Mostly it is not there. */
export async function NextLineFor({
  spaceKey,
  tripId,
  overScene,
}: {
  spaceKey: string;
  tripId: string;
  /** It hangs under the strip and stays there, and takes no room. */
  overScene?: boolean;
}) {
  const [trip, plans, items, links, now] = await Promise.all([
    getTrip(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    visitorNow(),
  ]);
  const next = packLine({
    spaceKey,
    trip,
    plans,
    today: now?.slice(0, 10) ?? null,
    listed: besidesLooks(forLeg(items, legOf(trip)), links).length,
  });
  return next && <NextLine tripId={tripId} next={next} overScene={overScene} />;
}
