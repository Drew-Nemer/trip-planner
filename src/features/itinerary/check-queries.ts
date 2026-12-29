import "server-only";
import { cache } from "react";
import { getOutfitLinks } from "@/features/outfits/queries";
import { homePoint } from "@/features/spaces/home";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { getDrives, getPlanTimings } from "@/features/travel/queries";
import { getTrip } from "@/features/trips/queries";
import type { Activity } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { visitorNow } from "@/lib/visitor-clock";
import { dayContext } from "./day-problems";
import { openTimes } from "./fits";
import { apart, goersByLooks } from "./goers";
import { goersByName } from "./goers-by-name";
import { isPlanOver } from "./over";
import { listActivities } from "./queries";
import { toMinutes } from "./slots";
import { checkTrip } from "./trip-check";

/** The problems somebody has said are fine, by their key. */
async function listQuietChecks(
  spaceKey: string,
  tripId: string,
): Promise<ReadonlySet<string>> {
  const rows = unwrap(
    await db(spaceKey).from("quiet_checks").select("key").eq("trip_id", tripId),
  );
  return new Set(rows.map(({ key }) => key));
}

/**
 * What the rules about time need to know of a trip: its plans, how long it
 * takes to get around, who goes where, and what time it is.
 */
export const getTripTimes = cache(async (spaceKey: string, tripId: string) => {
  const [trip, activities, timings, drives, people, looks, now] =
    await Promise.all([
      getTrip(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      getPlanTimings(spaceKey, tripId),
      getDrives(spaceKey),
      listPeople(spaceKey),
      getOutfitLinks(spaceKey, tripId),
      visitorNow(),
    ]);
  const byName = goersByName(people);
  const byLooks = goersByLooks(
    looks.outfits.map(({ id, person_id }) => ({
      person_id,
      plans: looks.activities
        .filter((link) => link.outfit_id === id)
        .map((link) => ({ id: link.activity_id })),
    })),
  );
  const goers = (plan: Activity) => byName(plan) ?? byLooks(plan);
  return {
    trip,
    activities,
    known: {
      timings,
      drives,
      tripMode: trip.travel_mode,
      apart: (a: Activity, b: Activity) => apart(goers(a), goers(b)),
    },
    /** The day and minute it is there, or undefined while that is not known. */
    now: now
      ? { day: now.slice(0, 10), minute: toMinutes(now.slice(11, 16)) }
      : undefined,
  };
});

/**
 * A trip read through for mistakes, for any page that shows them: what is
 * still to look at, what somebody has said is fine, and when each day is
 * open. Uses everything the app knows: travel times, outfits, home, and the
 * time it is once the trip is under way.
 */
export const getTripChecks = cache(async (spaceKey: string, tripId: string) => {
  const [{ trip, activities, known, now }, space, quiet] = await Promise.all([
    getTripTimes(spaceKey, tripId),
    getSpace(spaceKey),
    listQuietChecks(spaceKey, tripId),
  ]);
  const findings = checkTrip(trip, activities, {
    ...known,
    home: homePoint(space),
    from: now?.day,
    minute: now?.minute,
    isOver: (plan) =>
      isPlanOver(
        plan,
        activities,
        now ? { today: now.day, minutes: now.minute } : null,
      ),
  });
  return {
    findings: findings.filter(({ key }) => !quiet.has(key)),
    fine: findings.filter(({ key }) => quiet.has(key)),
    openTimes: openTimes(activities, trip, dayContext(activities, known), now),
  };
});
