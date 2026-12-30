import "server-only";
import { cache } from "react";
import { listActivities } from "@/features/itinerary/queries";
import { getOutfitLinks } from "@/features/outfits/queries";
import { homeOf, homePoint } from "@/features/spaces/home";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { getTrip } from "@/features/trips/queries";
import { apartFor } from "@/features/who-goes/who-goes";
import { db, unwrap, unwrapOrNone } from "@/lib/db";
import { type Ground, groundOf } from "./base";
import { getConditions } from "./conditions";
import { legKey, type PlanTiming, planTimings } from "./timing";
import type { Known } from "./ways";

/**
 * The drives looked up so far. A page shows its plans without them when they
 * can't be read. `isNeeded` throws instead, for reminders: those are written
 * down, and "leave by" ones would be taken away.
 */
const listLegs = cache(async (spaceKey: string, isNeeded: boolean) => {
  const legs = await db(spaceKey)
    .from("travel_legs")
    .select("origin, destination, minutes, meters");
  return isNeeded ? unwrap(legs) : unwrapOrNone(legs, "Drives");
});

/** How long the roads looked up so far are, in meters, by `legKey`. */
const getRoads = cache(
  async (spaceKey: string, isNeeded = false): Promise<Map<string, number>> =>
    new Map(
      (await listLegs(spaceKey, isNeeded)).map((leg) => [
        legKey(leg.origin, leg.destination),
        leg.meters,
      ]),
    ),
);

/** Minutes on the road between the points looked up so far, by `legKey`. */
export const getDrives = cache(
  async (spaceKey: string, isNeeded = false): Promise<Map<string, number>> =>
    new Map(
      (await listLegs(spaceKey, isNeeded)).map((leg) => [
        legKey(leg.origin, leg.destination),
        leg.minutes,
      ]),
    ),
);

/** What `dayEnds` and `wayBack` are worked out from, for a whole trip. */
export const getGround = cache(
  async (
    spaceKey: string,
    tripId: string,
  ): Promise<{ ground: Ground; known: Known }> => {
    const [trip, stops, plans, meters, drives, timings, space, people] =
      await Promise.all([
        getTrip(spaceKey, tripId),
        listStops(spaceKey, tripId),
        listActivities(spaceKey, tripId),
        getRoads(spaceKey),
        getDrives(spaceKey),
        getPlanTimings(spaceKey, tripId),
        getSpace(spaceKey),
        listPeople(spaceKey),
      ]);
    return {
      ground: {
        ...groundOf(trip, stops, plans, homeOf(space)),
        apart: apartFor(people),
      },
      known: {
        drives,
        meters,
        timings,
        tripMode: trip.travel_mode,
      },
    };
  },
);

/**
 * Travel time and "leave by" for each of a trip's plans, keyed by the plan's
 * id. A plan is only in the map once its drive is known.
 */
export const getPlanTimings = cache(
  async (
    spaceKey: string,
    tripId: string,
    /** Throws when the drives can't be read, for what is written down. */
    needsDrives = false,
  ): Promise<Map<string, PlanTiming>> => {
    const [
      trip,
      activities,
      outfitLinks,
      drives,
      roads,
      space,
      conditions,
      people,
    ] = await Promise.all([
      getTrip(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      getOutfitLinks(spaceKey, tripId),
      getDrives(spaceKey, needsDrives),
      getRoads(spaceKey, needsDrives),
      getSpace(spaceKey),
      getConditions(spaceKey, tripId),
      listPeople(spaceKey),
    ]);
    return planTimings(
      activities,
      drives,
      trip.get_ready_minutes,
      new Map(
        [
          ...Map.groupBy(outfitLinks.activities, (link) => link.activity_id),
        ].map(([planId, links]) => [
          planId,
          new Set(links.map((link) => link.outfit_id)),
        ]),
      ),
      trip.travel_mode,
      homePoint(space),
      conditions,
      apartFor(people),
      roads,
    );
  },
);
