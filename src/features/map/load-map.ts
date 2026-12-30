import "server-only";
import { cache } from "react";
import {
  type Look,
  looksOf,
  type Stop,
  stopsOf,
  whoWalks,
} from "@/features/board/stops";
import { buildItinerary } from "@/features/itinerary/days";
import { isTimeIn } from "@/features/itinerary/kinds";
import { listActivities } from "@/features/itinerary/queries";
import { getShownTimings } from "@/features/itinerary/shown-timings";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { listPackingItems } from "@/features/packing/queries";
import { walkersOf } from "@/features/path/walkers";
import { type SunTimes, sunTimes } from "@/features/sky/sun";
import { type Figure, figureOf } from "@/features/spaces/avatar";
import { getMe } from "@/features/spaces/me";
import { listPeople } from "@/features/spaces/queries";
import { pointOf } from "@/features/travel/between";
import { getGround } from "@/features/travel/queries";
import { getTrip } from "@/features/trips/queries";
import { getSkyPlace } from "@/features/weather/forecast";
import { ownDays } from "@/features/who-goes/own-day";
import type { Activity, Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { listRoads } from "./roads";
import { type MapDay, roadKeys, trackOf } from "./track";

/** One person's trip on the map. */
export type MapTraveller = {
  id: string;
  name: string | null;
  figure: Figure | undefined;
  /** The plans they go to. */
  plans: Activity[];
  days: MapDay[];
  /** The look they have on at each stop, by its id. */
  wears: Record<string, string | null>;
};

/** Everybody's days as places and the ways between them. */
export const loadTravellers = cache(
  async (
    spaceKey: string,
    tripId: string,
  ): Promise<{ travellers: MapTraveller[]; looks: Record<string, Look> }> => {
    const [trip, plans, links, items, people, { ground }, timings, me] =
      await Promise.all([
        getTrip(spaceKey, tripId),
        listActivities(spaceKey, tripId),
        getOutfitLinks(spaceKey, tripId),
        listPackingItems(spaceKey, tripId),
        listPeople(spaceKey),
        getGround(spaceKey, tripId),
        getShownTimings(spaceKey, tripId),
        getMe(spaceKey),
      ]);
    const outfits = buildOutfitViews(links, items, plans);
    const itinerary = buildItinerary(trip, plans);
    const goes = ownDays({ people, looks: outfits, plans });

    const travellerOf = (person: Person | null): MapTraveller => {
      const theirs = (plan: Activity) => goes(person?.id, plan);
      const own = {
        ...ground,
        plans: ground.plans.filter(theirs),
        apart: undefined,
      };
      const days = stopsOf(
        itinerary,
        outfits,
        person,
        (plan) => !isTimeIn(plan) || pointOf(plan) !== null,
      ).map(({ day, stops }) => ({
        day,
        stops: stops.filter(({ plan }) => theirs(plan)),
      }));
      return {
        id: person?.id ?? "",
        name: person?.name ?? null,
        figure: person ? figureOf(person.avatar) : undefined,
        plans: plans.filter(theirs),
        days: days.map(({ day, stops }) =>
          trackOf(day, stops, {
            ground: own,
            timings,
            tripMode: trip.travel_mode,
          }),
        ),
        wears: person
          ? wornBy(
              person.id,
              days.flatMap(({ stops }) => stops),
            )
          : {},
      };
    };

    // Whoever uses this device comes first, as on the path.
    const first = whoWalks(people, outfits, me?.id);
    const everyone = [
      ...people.filter(({ id }) => id === first?.id),
      ...people.filter(({ id }) => id !== first?.id),
    ];
    return {
      travellers: (everyone.length > 0 ? everyone : [null]).map(travellerOf),
      looks: looksOf(outfits, (id) => routes.outfit(spaceKey, tripId, id)),
    };
  },
);

function wornBy(id: string, stops: Stop[]): Record<string, string | null> {
  const [{ wears }] = walkersOf(
    [{ id, name: "", figure: undefined }],
    stops,
    { [id]: stops.map(({ outfit }) => outfit) },
    () => true,
  );
  return Object.fromEntries(stops.map((stop, at) => [stop.id, wears[at]]));
}

/**
 * The shapes of the roads that these days go along. Without them the map draws
 * curves, and asks for the roads again by itself.
 */
export async function shapesFor(
  spaceKey: string,
  travellers: MapTraveller[],
): Promise<Record<string, string>> {
  const roads = await listRoads(spaceKey).catch((error: Error) => {
    console.error("Roads could not be read:", error.message);
    return new Map<string, string>();
  });
  const keys = travellers.flatMap(({ days }) =>
    days.flatMap(({ ways }) => ways.flat().flatMap(roadKeys)),
  );
  return Object.fromEntries(
    keys.flatMap((key) => {
      const path = roads.get(key);
      return path ? [[key, path]] : [];
    }),
  );
}

/** When the sun rises and sets on each day, where they are that day. */
export async function sunOver(
  days: MapDay[],
): Promise<Record<string, SunTimes>> {
  const towns = [...new Set(days.flatMap(({ town }) => town ?? []))];
  const found = await Promise.all(towns.map(getSkyPlace));
  return Object.fromEntries(
    days.map(({ day, town }) => [
      day,
      sunTimes(town ? found[towns.indexOf(town)] : null, day),
    ]),
  );
}
