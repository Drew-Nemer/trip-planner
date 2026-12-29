import "server-only";
import { buildItinerary } from "@/features/itinerary/days";
import { placeQuery } from "@/features/itinerary/maps";
import { refreshReminders } from "@/features/reminders/refresh";
import { homeOf } from "@/features/spaces/home";
import { layOutRoute, legOn } from "@/features/stops/route";
import { apartFor } from "@/features/who-goes/who-goes";
import type { Activity, Space } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { fillPlaces, groundOf } from "./base";
import { drive, locate, type Point } from "./services";
import { drivesNeeded, legKey } from "./timing";
import { drivesBack } from "./ways";

/** The services ask for no more than one request a second. */
const PAUSE_MS = 1100;
/** Most lookups in one go, so a pasted itinerary cannot become heavy use. */
export const MOST_AT_ONCE = 8;

export const pause = () =>
  new Promise((resolve) => setTimeout(resolve, PAUSE_MS));

export function toPoint(key: string): Point {
  const [lat, lon] = key.split(",").map(Number);
  return { lat, lon };
}

/** Trips being looked up right now, and whether one changed since it began. */
const underWay = new Map<string, { isStale: boolean }>();

/**
 * Brings a trip's travel times up to date: finds on the map any plan whose
 * address is new or changed, then fetches any drive between plans that is
 * not known yet. Meant to run after a response has been sent. It never
 * throws, because a plan must save whether or not a map service is up, and
 * whatever it could not do is picked up the next time a plan changes.
 *
 * Several plans saved at once are looked up in one go, not beside each other,
 * so that the services are still asked no more than once a second.
 */
export async function locateTrip(spaceKey: string, tripId: string) {
  const before = underWay.get(tripId);
  if (before) {
    before.isStale = true;
    return;
  }
  const run = { isStale: true };
  underWay.set(tripId, run);
  try {
    while (run.isStale) {
      run.isStale = false;
      await findHome(spaceKey);
      await findPlans(spaceKey, tripId);
      await fetchDrives(spaceKey, tripId);
    }
  } catch (error) {
    console.error("Travel times could not be updated", error);
  } finally {
    underWay.delete(tripId);
  }
  // Reminders go by these times, so they are written again after them.
  await refreshReminders(spaceKey, tripId);
}

/** Every plan of a trip, with the ideas on the shelf. */
async function readActivities(spaceKey: string, tripId: string) {
  return unwrap(
    await db(spaceKey).from("activities").select("*").eq("trip_id", tripId),
  );
}

/** Finds the household's home on the map, once for each address typed. */
async function findHome(spaceKey: string) {
  const client = db(spaceKey);
  const space: Space | null = unwrap(
    await client.from("spaces").select("*").maybeSingle(),
  );
  if (!space || space.home === space.home_located_as) return;
  const point = space.home === null ? null : await locate(space.home);
  unwrap(
    await client
      .from("spaces")
      .update({
        home_lat: point?.lat ?? null,
        home_lon: point?.lon ?? null,
        home_located_as: space.home,
      })
      .eq("id", space.id),
  );
  if (space.home !== null) await pause();
}

async function findPlans(spaceKey: string, tripId: string) {
  const client = db(spaceKey);
  const [trips, stops, activities] = await Promise.all([
    client.from("trips").select("*").eq("id", tripId).then(unwrap),
    client.from("stops").select("*").eq("trip_id", tripId).then(unwrap),
    readActivities(spaceKey, tripId),
  ]);
  const trip = trips[0];
  if (!trip) return;
  // An idea on the shelf is found on the map too, but its day isn't real yet.
  const placed = activities.filter((activity) => !activity.on_shelf);
  const days = buildItinerary(trip, placed).map(({ day }) => day);
  const legs = layOutRoute(stops, days);
  // Where they are staying is found once, with the stay itself.
  const wanted = (activity: Activity) =>
    activity.goes_to
      ? null
      : placeQuery(activity, legOn(legs, activity.day)?.stop.place);

  // Answers already known, so the hotel named on three days is asked once.
  const known = new Map<string, Point | null>();
  for (const activity of activities) {
    if (activity.located_as && activity.located_as === wanted(activity)) {
      known.set(
        activity.located_as,
        activity.lat !== null && activity.lon !== null
          ? { lat: activity.lat, lon: activity.lon }
          : null,
      );
    }
  }

  let asked = 0;
  for (const activity of activities) {
    const query = wanted(activity);
    if (query === activity.located_as) continue;
    let point: Point | null = null;
    if (query !== null) {
      if (known.has(query)) {
        point = known.get(query) ?? null;
      } else {
        if (asked === MOST_AT_ONCE) continue;
        if (asked > 0) await pause();
        asked += 1;
        point = await locate(query);
        known.set(query, point);
      }
    }
    unwrap(
      await client
        .from("activities")
        .update({
          lat: point?.lat ?? null,
          lon: point?.lon ?? null,
          located_as: query,
        })
        .eq("id", activity.id),
    );
  }
}

async function fetchDrives(spaceKey: string, tripId: string) {
  const client = db(spaceKey);
  const [activities, legs, trips, stops, space, people] = await Promise.all([
    readActivities(spaceKey, tripId),
    client.from("travel_legs").select("origin, destination").then(unwrap),
    client.from("trips").select("*").eq("id", tripId).then(unwrap),
    client.from("stops").select("*").eq("trip_id", tripId).then(unwrap),
    client.from("spaces").select("*").maybeSingle().then(unwrap),
    client.from("people").select("id, name").then(unwrap),
  ]);
  const trip = trips[0];
  if (!trip || activities.length === 0) return;
  const { space_id, travel_mode } = trip;
  const home = space && homeOf(space);
  const plans = fillPlaces(
    activities.filter((activity) => !activity.on_shelf),
    home,
  );
  const have = new Set(legs.map((leg) => legKey(leg.origin, leg.destination)));
  const there = drivesNeeded(plans, travel_mode, home?.point, apartFor(people));
  const known = new Set([
    ...have,
    ...there.map((leg) => legKey(leg.origin, leg.destination)),
  ]);
  const missing = [
    ...there.filter((leg) => !have.has(legKey(leg.origin, leg.destination))),
    // Leave-by times go first. For a way back, the way there will do.
    ...drivesBack(groundOf(trip, stops, plans, home), travel_mode).filter(
      (leg) =>
        !known.has(legKey(leg.origin, leg.destination)) &&
        !known.has(legKey(leg.destination, leg.origin)),
    ),
  ].slice(0, MOST_AT_ONCE);

  for (const [index, leg] of missing.entries()) {
    if (index > 0) await pause();
    const found = await drive(toPoint(leg.origin), toPoint(leg.destination));
    if (!found) continue;
    unwrap(
      await client
        .from("travel_legs")
        .upsert({ ...leg, ...found, space_id }, { ignoreDuplicates: true }),
    );
  }
}
