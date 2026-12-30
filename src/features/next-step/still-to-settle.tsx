import { getTripChecks } from "@/features/itinerary/check-queries";
import { listActivities } from "@/features/itinerary/queries";
import { getOutfitLinks } from "@/features/outfits/queries";
import { forLeg, legOf } from "@/features/packing/leg";
import { besidesLooks } from "@/features/packing/looks";
import { listPackingItems } from "@/features/packing/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute } from "@/features/stops/route";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { visitorNow } from "@/lib/visitor-clock";
import { openPoints } from "./open-points";
import { packPoint } from "./pack-point";
import { SettleButton } from "./settle-button";

/**
 * What a trip still needs before they leave, as one small number in the strip
 * at the top. With nothing to settle there is nothing to see. It has to stand
 * inside `PlanPanels`, which opens the plans it names.
 */
export async function StillToSettle({
  spaceKey,
  tripId,
}: {
  spaceKey: string;
  tripId: string;
}) {
  const [trip, plans, stops, items, links, checks, now] = await Promise.all([
    getTrip(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    getTripChecks(spaceKey, tripId),
    visitorNow(),
  ]);
  const legs = layOutRoute(stops, eachDay(trip.start_date, trip.end_date));
  const points = openPoints({
    trip,
    places: legs.map(({ stop, from, to }) => ({ name: stop.place, from, to })),
    plans,
    ...checks,
  });
  const pack = packPoint({
    spaceKey,
    tripId,
    plans,
    listed: besidesLooks(forLeg(items, legOf(trip)), links).length,
  });
  if (pack) points.push(pack);
  return (
    points.length > 0 && (
      <SettleButton
        tripId={tripId}
        points={points}
        leaves={trip.start_date}
        nowOnServer={now}
      />
    )
  );
}
