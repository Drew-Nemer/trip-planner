import type { Metadata } from "next";
import { looksOf, stopsOf, whoWalks } from "@/features/board/stops";
import type { Traveller } from "@/features/days/days";
import { loadNeeding, needingOf } from "@/features/days/needing";
import { TripScenes } from "@/features/days/trip-scenes";
import { buildItinerary } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { RunningLateFor } from "@/features/late/running-late-for";
import { tripMenu } from "@/features/navigation/queries";
import { outfitsHref, packingHref } from "@/features/navigation/trip-views";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { sortBags } from "@/features/packing/bags";
import { forLeg, legOf } from "@/features/packing/leg";
import { listBags, listPackingItems } from "@/features/packing/queries";
import { pathDays } from "@/features/path/path-days";
import { walkersOf } from "@/features/path/walkers";
import { sceneryFor } from "@/features/pictures/scenery";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { figureOf } from "@/features/spaces/avatar";
import { getMe } from "@/features/spaces/me";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute } from "@/features/stops/route";
import { RememberTrip } from "@/features/support/seen-trip";
import { getPlanTimings } from "@/features/travel/queries";
import { getTrip } from "@/features/trips/queries";
import { ownDays } from "@/features/who-goes/own-day";
import type { Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { visitorNow } from "@/lib/visitor-clock";

export const metadata: Metadata = { title: "Trip" };

type Props = { params: Promise<{ spaceKey: string; tripId: string }> };

export default async function BoardPage({ params }: Props) {
  const { spaceKey, tripId } = await params;
  return (
    <PlanPanels spaceKey={spaceKey} tripId={tripId}>
      <Scenes params={params} />
    </PlanPanels>
  );
}

async function Scenes({ params }: Props) {
  const { spaceKey, tripId } = await params;
  const [
    trip,
    places,
    activities,
    links,
    items,
    people,
    timings,
    menu,
    now,
    loaded,
    me,
    bags,
  ] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listPeople(spaceKey),
    getPlanTimings(spaceKey, tripId),
    tripMenu(spaceKey, tripId),
    visitorNow(),
    loadNeeding(spaceKey, tripId),
    getMe(spaceKey),
    listBags(spaceKey, tripId),
  ]);
  const outfits = buildOutfitViews(links, items, activities);
  const itinerary = buildItinerary(trip, activities);
  // Whoever uses this device, then everyone else with something to wear.
  const first = whoWalks(people, outfits, me?.id);
  const going = [
    ...people.filter(({ id }) => id === first?.id),
    ...people.filter(
      ({ id }) =>
        id !== first?.id && outfits.some((outfit) => outfit.person_id === id),
    ),
  ];
  const everyone = going.length > 0 ? going : [null];
  const seen = everyone.map((person) => stopsOf(itinerary, outfits, person));

  const legs = layOutRoute(
    places,
    itinerary.map(({ day }) => day),
  );
  const parts = legs.length
    ? legs.map(({ stop, from, to }) => ({ name: stop.place, from, to }))
    : [{ name: null, from: trip.start_date, to: trip.end_date }];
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
  const paths = seen.map((days) => pathDays(days, parts));
  const [days] = paths;

  const goes = ownDays({ people, looks: outfits, plans: activities });
  const list = forLeg(items, legOf(trip));
  const traveller = (person: Person | null, index: number): Traveller => {
    const own = list.filter(
      ({ person_id }) => !person || !person_id || person_id === person.id,
    );
    const who = person?.id;
    return {
      id: who ?? "",
      name: person?.name ?? null,
      figure: person ? figureOf(person.avatar) : undefined,
      plans: activities.filter((plan) => goes(who, plan)),
      days: seen[index].map(({ day, stops }, at) => ({
        day,
        stops: stops.filter(({ plan }) => goes(who, plan)),
        tonight: itinerary[at].staying.find((stay) => stay.day < day) ?? null,
      })),
      bag: {
        leg: legOf(trip),
        things: own.map(({ id, packed, packed_at, home_at }) => ({
          id,
          packed,
          packed_at,
          home_at,
        })),
      },
      links: {
        plan: routes.trip(spaceKey, tripId),
        outfits: outfitsHref(spaceKey, tripId, { who }),
        packing: packingHref(spaceKey, tripId, { who }),
      },
    };
  };

  return (
    <>
      <RememberTrip tripId={tripId} name={trip.name} scene={land[0].scene} />
      <TripScenes
        spaceKey={spaceKey}
        trip={trip}
        menu={menu}
        looks={looksOf(outfits, (id) => routes.outfit(spaceKey, tripId, id))}
        nowOnServer={now}
        needing={needingOf({
          trip,
          places,
          activities,
          outfits,
          items,
          timings,
          now,
          loaded,
        })}
        wardrobe={{
          outfits: links.outfits,
          links: { items: links.items },
          packingItems: items,
          bags: sortBags(bags.onTrip, people),
          people: people.map(({ id, avatar }) => ({ id, avatar })),
        }}
        late={<RunningLateFor spaceKey={spaceKey} tripId={tripId} />}
        days={{ travellers: everyone.map(traveller), timings }}
        path={{
          days,
          places: land,
          walkers: walkersOf(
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
            goes,
          ),
        }}
      />
    </>
  );
}
