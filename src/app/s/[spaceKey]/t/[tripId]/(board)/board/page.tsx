import type { Metadata } from "next";
import { looksOf, stopsOf, whoWalks } from "@/features/board/stops";
import { AddPlan, addingTo } from "@/features/itinerary/add-plan";
import { buildItinerary } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { TripTools } from "@/features/navigation/trip-tools";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { listPackingItems } from "@/features/packing/queries";
import { pathDays } from "@/features/path/path-days";
import { TripPath } from "@/features/path/trip-path";
import { walkersOf } from "@/features/path/walkers";
import { sceneryFor } from "@/features/pictures/scenery";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { figureOf } from "@/features/spaces/avatar";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute } from "@/features/stops/route";
import { RememberTrip } from "@/features/support/seen-trip";
import { getPlanTimings } from "@/features/travel/queries";
import { getTrip } from "@/features/trips/queries";
import { routes } from "@/lib/routes";
import { visitorNow } from "@/lib/visitor-clock";

export const metadata: Metadata = { title: "Trip" };

type Props = { params: Promise<{ spaceKey: string; tripId: string }> };

export default async function BoardPage({ params }: Props) {
  const { spaceKey, tripId } = await params;
  return (
    <>
      <TitleBar
        spaceKey={spaceKey}
        tripId={tripId}
        tools={<TripTools spaceKey={spaceKey} tripId={tripId} look="path" />}
        zoom={{ look: "path", days: "all" }}
        add={<AddPlan spaceKey={spaceKey} tripId={tripId} />}
      />
      <PlanPanels spaceKey={spaceKey} tripId={tripId}>
        <WholeTrip params={params} />
      </PlanPanels>
    </>
  );
}

async function WholeTrip({ params }: Props) {
  const { spaceKey, tripId } = await params;
  const [trip, places, activities, links, items, people, adding, timings, now] =
    await Promise.all([
      getTrip(spaceKey, tripId),
      listStops(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      getOutfitLinks(spaceKey, tripId),
      listPackingItems(spaceKey, tripId),
      listPeople(spaceKey),
      addingTo(spaceKey, tripId),
      getPlanTimings(spaceKey, tripId),
      visitorNow(),
    ]);
  const outfits = buildOutfitViews(links, items, activities);
  const itinerary = buildItinerary(trip, activities);
  // Everyone who has something to wear on this trip.
  const first = whoWalks(people, outfits);
  const going = people.filter(
    ({ id }) =>
      id === first?.id || outfits.some((outfit) => outfit.person_id === id),
  );
  const seen = going.map((person) => stopsOf(itinerary, outfits, person));
  const legs = layOutRoute(
    places,
    itinerary.map(({ day }) => day),
  );
  const parts = legs.length
    ? legs.map(({ stop, from, to }) => ({ name: stop.place, from, to }))
    : [{ name: null, from: trip.start_date, to: trip.end_date }];
  const paths = (seen.length ? seen : [stopsOf(itinerary, outfits, null)]).map(
    (days) => pathDays(days, parts),
  );
  const [days] = paths;
  const land = parts.map(({ name, from, to }) => ({
    name,
    from,
    to,
    scene: sceneryFor({
      places: name && legs.length > 1 ? [name] : [trip.name, name ?? ""],
      plans: activities.filter(
        ({ day, category }) =>
          from <= day && day <= to && category !== "travel",
      ),
    })[0],
  }));
  return (
    <>
      <RememberTrip tripId={tripId} name={trip.name} scene={land[0].scene} />
      <TripPath
        tripId={tripId}
        adding={adding}
        days={days}
        places={land}
        walkers={walkersOf(
          going.map(({ id, name, avatar }) => ({
            id,
            name,
            figure: figureOf(avatar),
          })),
          days.flatMap(({ stops }) => stops),
          Object.fromEntries(
            going.map(({ id }, index) => [
              id,
              paths[index].flatMap(({ stops }) =>
                stops.map(({ outfit }) => outfit),
              ),
            ]),
          ),
        )}
        looks={looksOf(outfits, (id) => routes.outfit(spaceKey, tripId, id))}
        nowOnServer={now}
        leaveBy={Object.fromEntries(
          [...timings].flatMap(([id, { leaveBy }]) =>
            leaveBy ? [[id, leaveBy]] : [],
          ),
        )}
      />
    </>
  );
}
