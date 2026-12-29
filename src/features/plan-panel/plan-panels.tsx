import type { ReactNode } from "react";
import { buildItinerary } from "@/features/itinerary/days";
import { isReturn, isTimeIn } from "@/features/itinerary/kinds";
import { mapQuery } from "@/features/itinerary/maps";
import { PlanNotices } from "@/features/itinerary/plan-notice";
import { listActivities } from "@/features/itinerary/queries";
import { slotFor } from "@/features/outfits/garments";
import { getOutfitLinks } from "@/features/outfits/queries";
import { listPackingItems } from "@/features/packing/queries";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute, legOn } from "@/features/stops/route";
import { getConditions } from "@/features/travel/conditions";
import { getPlanTimings } from "@/features/travel/queries";
import { departsBy, slowedBySnow, usualSpare } from "@/features/travel/spare";
import { isTheJourney, ownGetReady } from "@/features/travel/timing";
import { getTrip } from "@/features/trips/queries";
import type { Activity } from "@/lib/database.types";
import { PanelHost } from "./panel-host";
import type { OpenableLook, OpenablePlan } from "./types";

/** False for a drive that is the plan itself, and for time spent in. */
const isReached = (plan: Activity) => !isTheJourney(plan) && !isTimeIn(plan);

/**
 * Wrap a page in this and any plan on it can be opened: put `OpenPlan` with
 * the plan's id around whatever should be tapped. There is one panel for the
 * whole page, so a list, a calendar and a board all open the same one. What
 * it needs is read once per request, however many places ask for it.
 */
export async function PlanPanels({
  spaceKey,
  tripId,
  children,
}: {
  spaceKey: string;
  tripId: string;
  children: ReactNode;
}) {
  const [
    trip,
    stops,
    activities,
    links,
    packingItems,
    people,
    timings,
    conditions,
  ] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listPeople(spaceKey),
    getPlanTimings(spaceKey, tripId),
    getConditions(spaceKey, tripId),
  ]);
  const itinerary = buildItinerary(trip, activities);
  const days = itinerary.map(({ day }) => day);
  const legs = layOutRoute(stops, days);

  const plans: OpenablePlan[] = itinerary.flatMap(
    ({ day, activities: onDay }) => {
      const town = legOn(legs, day)?.stop.place;
      return onDay.map((activity, index) => {
        const before = onDay
          .slice(0, index)
          .findLast((other) => other.location && other.status !== "idea");
        return {
          activity,
          timing: timings.get(activity.id),
          reaching: isReached(activity)
            ? {
                departs: departsBy(activity),
                usualSpare:
                  activity.start_time && !isReturn(activity)
                    ? usualSpare(activity, trip.travel_mode, conditions)
                    : null,
                snow: slowedBySnow(activity, trip.travel_mode, conditions),
              }
            : null,
          readyAt: ownGetReady(activity, onDay)?.start_time ?? null,
          findOnMap: mapQuery(activity, town),
          comingFrom: before ? mapQuery(before, town) : null,
          worn: links.activities
            .filter((link) => link.activity_id === activity.id)
            .map((link) => link.outfit_id),
        };
      });
    },
  );

  const items = new Map(packingItems.map((item) => [item.id, item]));
  const looks: OpenableLook[] = links.outfits.map((outfit) => ({
    outfit,
    pieces: links.items
      .filter((link) => link.outfit_id === outfit.id)
      .flatMap((link) => items.get(link.packing_item_id) ?? [])
      .map((item) => ({
        id: item.id,
        name: item.name,
        slot: slotFor(item),
        packed: item.packed,
        packed_at: item.packed_at,
      })),
  }));

  return (
    <PlanNotices>
      <PanelHost
        spaceKey={spaceKey}
        tripId={tripId}
        tripMode={trip.travel_mode}
        tripEnd={trip.end_date}
        days={days}
        plans={plans}
        looks={looks}
        people={people}
      >
        {children}
      </PanelHost>
    </PlanNotices>
  );
}
