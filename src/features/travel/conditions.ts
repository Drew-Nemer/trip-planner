import "server-only";
import { after } from "next/server";
import { cache } from "react";
import { buildItinerary } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { tripForecast } from "@/features/outfits/trip-forecast";
import { getSpace } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute, legOn } from "@/features/stops/route";
import { getTrip } from "@/features/trips/queries";
import { getCountry } from "@/features/weather/forecast";
import { isSnowOrIce } from "@/features/weather/soon";
import type { Activity } from "@/lib/database.types";
import { TRAVEL_MODES } from "./modes";
import { CALM, type Conditions, departsBy, reachedBy } from "./spare";

/** Nothing on a page waits longer than this for the weather. */
const PATIENCE_MS = 1500;

/**
 * The snow and the flights abroad of a trip, which change how much time to
 * leave. Only asked for when a plan depends on it. When nothing answers in
 * time, the usual amounts stand.
 */
export const getConditions = cache(
  async (spaceKey: string, tripId: string): Promise<Conditions> => {
    const [trip, activities] = await Promise.all([
      getTrip(spaceKey, tripId),
      listActivities(spaceKey, tripId),
    ]);
    const open = activities.filter(
      (plan) => plan.start_time && plan.spare_minutes == null,
    );
    const drives = open.some((plan) => {
      const { byRoad, ownPace } =
        TRAVEL_MODES[reachedBy(plan, trip.travel_mode)];
      return byRoad && ownPace;
    });
    const flights = open.filter((plan) => departsBy(plan) === "plane");
    const [snowyDays, abroad] = await Promise.all([
      drives ? inTime(snowy(spaceKey, tripId, activities)) : null,
      flights.length > 0
        ? inTime(flightsAbroad(spaceKey, tripId, activities, flights))
        : null,
    ]);
    return {
      snowyDays: snowyDays ?? CALM.snowyDays,
      abroad: abroad ?? CALM.abroad,
    };
  },
);

async function snowy(
  spaceKey: string,
  tripId: string,
  activities: Activity[],
): Promise<Set<string>> {
  const forecast = await tripForecast(spaceKey, tripId, activities);
  return new Set(
    Object.entries(forecast?.days ?? {}).flatMap(([day, { code }]) =>
      isSnowOrIce(code) ? day : [],
    ),
  );
}

/**
 * The flights that end in another country than they start in, going by the
 * trip's places: the way there, the way home, and from one stop to the next.
 */
async function flightsAbroad(
  spaceKey: string,
  tripId: string,
  activities: Activity[],
  flights: Activity[],
): Promise<Set<string>> {
  const [trip, stops, space] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    getSpace(spaceKey),
  ]);
  const legs = layOutRoute(
    stops,
    buildItinerary(trip, activities).map(({ day }) => day),
  );
  const country = new Map(
    await Promise.all(
      legs.map(
        async ({ stop }) => [stop.id, await getCountry(stop.place)] as const,
      ),
    ),
  );
  // The home address itself is only read here, never looked up. Without one
  // that names its country, home is taken to be in the United States.
  const isHome = ({ code, name }: { code: string; name: string }) =>
    code === "US" || !!space.home?.toLowerCase().includes(name.toLowerCase());

  return new Set(
    flights.flatMap((flight) => {
      const leg = legOn(legs, flight.day);
      const here = leg && country.get(leg.stop.id);
      if (!here) return [];
      const index = legs.indexOf(leg);
      const isWayThere = flight.day === leg.from;
      const isWayHome = index === legs.length - 1 && flight.day === leg.to;
      if (isWayThere && index > 0) {
        const before = country.get(legs[index - 1].stop.id);
        return before && before.code !== here.code ? flight.id : [];
      }
      return (isWayThere || isWayHome) && !isHome(here) ? flight.id : [];
    }),
  );
}

/**
 * An answer of the weather service, or null when it takes too long. One that
 * comes later is still waited for after the page was sent, so that it can be
 * kept for the next one.
 */
export async function inTime<T>(answer: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isLate = false;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      isLate = true;
      resolve(null);
    }, PATIENCE_MS);
  });
  try {
    const first = await Promise.race([answer, late]);
    if (isLate) after(() => answer.catch(() => null));
    return first;
  } finally {
    clearTimeout(timer);
  }
}
