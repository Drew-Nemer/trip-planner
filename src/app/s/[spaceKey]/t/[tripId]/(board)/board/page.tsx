import type { Metadata } from "next";
import { looksOf, stopsOf, whoWalks } from "@/features/board/stops";
import type { Traveller } from "@/features/days/days";
import { loadNeeding, needingOf } from "@/features/days/needing";
import { TripScenes } from "@/features/days/trip-scenes";
import { gmailClient } from "@/features/gmail/google";
import { buildItinerary } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { getShownTimings } from "@/features/itinerary/shown-timings";
import { RunningLateFor } from "@/features/late/running-late-for";
import { tripMenu } from "@/features/navigation/queries";
import { outfitsHref, packingHref } from "@/features/navigation/trip-views";
import { NextLineFor } from "@/features/next-step/next-line-for";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { sortBags } from "@/features/packing/bags";
import { forLeg, legOf } from "@/features/packing/leg";
import { listBags, listPackingItems } from "@/features/packing/queries";
import { pathDays } from "@/features/path/path-days";
import { walkersOf } from "@/features/path/walkers";
import { landsOf } from "@/features/pictures/lands";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { figureOf } from "@/features/spaces/avatar";
import { getMe } from "@/features/spaces/me";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { RememberTrip } from "@/features/support/seen-trip";
import { getTrip } from "@/features/trips/queries";
import { ownDays } from "@/features/who-goes/own-day";
import type { Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { visitorNow } from "@/lib/visitor-clock";

export const metadata: Metadata = { title: "Trip" };

type Props = {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{ days?: string; day?: string }>;
};

export default async function BoardPage({ params, searchParams }: Props) {
  const { spaceKey, tripId } = await params;
  return (
    <PlanPanels spaceKey={spaceKey} tripId={tripId}>
      <Scenes params={params} searchParams={searchParams} />
    </PlanPanels>
  );
}

async function Scenes({ params, searchParams }: Props) {
  const { spaceKey, tripId } = await params;
  const { days: daysAsked, day: dayAsked } = await searchParams;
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
    getShownTimings(spaceKey, tripId),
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

  const lands = landsOf({ trip, stops: places, plans: activities });
  const paths = seen.map((days) => pathDays(days, lands));
  const [days] = paths;

  const goes = ownDays({ people, looks: outfits, plans: activities });
  const list = forLeg(items, legOf(trip));
  const traveller = (person: Person | null, index: number): Traveller => {
    const own = list.filter(
      ({ person_id, wearing }) =>
        !wearing && (!person || !person_id || person_id === person.id),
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
      <RememberTrip tripId={tripId} name={trip.name} scene={lands[0].scene} />
      <TripScenes
        asked={{ days: daysAsked, day: dayAsked }}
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
        late={<RunningLateFor spaceKey={spaceKey} tripId={tripId} short />}
        next={<NextLineFor spaceKey={spaceKey} tripId={tripId} overScene />}
        canReadMail={gmailClient() !== null}
        days={{ travellers: everyone.map(traveller), timings }}
        path={{
          days,
          places: lands,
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
