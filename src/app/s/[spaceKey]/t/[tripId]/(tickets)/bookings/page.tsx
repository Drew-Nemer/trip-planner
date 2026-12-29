import type { Metadata } from "next";
import { AddAnything } from "@/features/add-plan/add-anything";
import type { Ticket } from "@/features/bookings/booking-ticket";
import {
  BOOKING_KINDS,
  type BookingKind,
  gapsFrom,
  isBooking,
  listBookings,
  type Only,
  readOnly,
} from "@/features/bookings/bookings";
import { BookingsList } from "@/features/bookings/bookings-list";
import { KindPicture } from "@/features/bookings/kind-picture";
import { addReadPlans } from "@/features/confirmations/actions";
import { nightScene } from "@/features/day-list/night";
import { CheckGmail } from "@/features/gmail/check-gmail";
import { saveActivity } from "@/features/itinerary/actions";
import { getTripChecks } from "@/features/itinerary/check-queries";
import { goersByName } from "@/features/itinerary/goers-by-name";
import { directionsLink, mapQuery } from "@/features/itinerary/maps";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { TripTools } from "@/features/navigation/trip-tools";
import { listPhotos } from "@/features/photos/store";
import { sceneryFor } from "@/features/pictures/scenery";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute, legOn } from "@/features/stops/route";
import { reachedBy } from "@/features/travel/spare";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { visitorNow } from "@/lib/visitor-clock";

export const metadata: Metadata = { title: "Bookings" };

const KINDS: Only[] = [
  ...(Object.keys(BOOKING_KINDS) as BookingKind[]),
  "missing",
];
const labelOf = (kind: Only) =>
  kind === "missing" ? "To book" : BOOKING_KINDS[kind];

/** Every ticket, table and stay of the trip, and what is still to book. */
export default async function BookingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{ only?: string | string[] }>;
}) {
  const { spaceKey, tripId } = await params;
  const only = readOnly((await searchParams).only);
  const [trip, plans, stops, people, pictures, checks, now] = await Promise.all(
    [
      getTrip(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      listStops(spaceKey, tripId),
      listPeople(spaceKey),
      listPhotos(spaceKey, tripId, "ticket"),
      getTripChecks(spaceKey, tripId),
      visitorNow(),
    ],
  );

  const gaps = gapsFrom(
    checks.findings,
    plans,
    trip,
    now?.slice(0, 10) ?? null,
  );
  const { counts } = listBookings(plans, gaps, null);
  const byName = goersByName(people);
  const legs = layOutRoute(stops, eachDay(trip.start_date, trip.end_date));
  const missing = new Set(gaps.map(({ planId }) => planId));
  const shown = plans.filter((plan) => isBooking(plan) || missing.has(plan.id));
  const tickets = shown.map((plan): Ticket => {
    const goers = plan.goers ?? byName(plan) ?? [];
    // Alone on a trip there is nobody to tell apart.
    const who =
      people.length > 1 ? people.filter(({ id }) => goers.includes(id)) : [];
    const [first] = who;
    const leg = legOn(legs, plan.day);
    const to = mapQuery(plan, leg?.stop.place);
    return {
      plan,
      picture: pictures.get(plan.id) ?? null,
      whose:
        who.length === 1 ? { name: first.name, avatar: first.avatar } : null,
      who: who.map(({ name }) => name),
      scene: nightScene(leg, [trip.name], plans),
      directions:
        to && directionsLink(null, to, reachedBy(plan, trip.travel_mode)),
    };
  });
  const [scene] = sceneryFor({
    places: [trip.name, ...stops.map(({ place }) => place)],
    plans: plans.filter(({ category }) => category !== "travel"),
  });

  const everything = routes.bookings(spaceKey, tripId);
  return (
    <>
      <TitleBar
        spaceKey={spaceKey}
        tripId={tripId}
        title="Bookings"
        named
        only={
          only ? { label: `${labelOf(only)} only`, all: everything } : undefined
        }
        tools={
          <TripTools
            spaceKey={spaceKey}
            tripId={tripId}
            look="bookings"
            kinds={{
              current: only ?? "all",
              choices: [
                {
                  value: "all",
                  label: "All",
                  icon: <KindPicture kind="all" />,
                  count: counts.all,
                  href: everything,
                },
                // Only what this trip has, and what is picked now.
                ...KINDS.filter(
                  (kind) => counts[kind] > 0 || kind === only,
                ).map((kind) => ({
                  value: kind,
                  label: labelOf(kind),
                  icon: <KindPicture kind={kind} />,
                  count: counts[kind],
                  href: `${everything}?only=${kind}`,
                })),
              ],
            }}
          />
        }
        add={<AddAnything page="trip" />}
      />
      <div aria-hidden className="pointer-events-none fixed inset-0">
        <SceneryPicture scene={scene} />
        <div className="absolute inset-0 bg-linear-to-r from-white/75 via-white/40 to-white/20" />
      </div>
      <PlanPanels spaceKey={spaceKey} tripId={tripId}>
        <section
          aria-label="Bookings"
          className="relative flex-1 pt-[calc(var(--frame-top)+0.75rem)] pr-2.5 pb-[calc(var(--frame-bottom)+2rem)] pl-3.25 md:pt-[calc(var(--frame-top)+1.25rem)] md:pr-9 md:pl-9"
        >
          <BookingsList
            spaceKey={spaceKey}
            trip={{
              id: trip.id,
              start_date: trip.start_date,
              end_date: trip.end_date,
            }}
            tickets={tickets}
            gaps={gaps}
            only={only}
            everything={everything}
            adding={{
              tripMode: trip.travel_mode,
              onPaste: addReadPlans.bind(null, spaceKey, tripId),
              onSave: saveActivity.bind(null, spaceKey, tripId, null),
              mail: <CheckGmail spaceKey={spaceKey} tripId={tripId} />,
            }}
            nowOnServer={now}
          />
        </section>
      </PlanPanels>
    </>
  );
}
