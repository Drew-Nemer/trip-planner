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
import { drive, locate, NotTaken, type Point } from "./services";
import { drivesNeeded, legKey } from "./timing";
import { drivesBack } from "./ways";

/** The services ask for no more than one request a second. */
const PAUSE_MS = 1100;
/** Most lookups in one go, so a pasted itinerary cannot become heavy use. */
export const MOST_AT_ONCE = 8;
/** How often one change to a trip goes on with what was left over. */
const MOST_ROUNDS = 3;
/** A service that failed this often in a row is left alone. */
const MOST_FAILURES = 2;

export const pause = () =>
  new Promise((resolve) => setTimeout(resolve, PAUSE_MS));

export function toPoint(key: string): Point {
  const [lat, lon] = key.split(",").map(Number);
  return { lat, lon };
}

/** How it goes with one of the services while a trip is looked up. */
type Service = {
  asked: number;
  /** Failures one after the other. */
  failures: number;
  /** Whether a question was left without an answer that may still come. */
  hasMissed: boolean;
};

const isAway = (service: Service) => service.failures >= MOST_FAILURES;

/**
 * Asks a service one thing, a second after the one before. Gives undefined
 * when it could not be asked, so that the next plan still gets its turn.
 */
async function ask<T>(
  service: Service,
  question: () => Promise<T>,
): Promise<T | undefined> {
  if (service.asked > 0) await pause();
  service.asked += 1;
  try {
    const answer = await question();
    service.failures = 0;
    return answer;
  } catch (error) {
    // One question it would not take says nothing about the others.
    if (!(error instanceof NotTaken)) {
      service.failures += 1;
      service.hasMissed = true;
    }
    // Only what went wrong. What was asked is somebody's address, and an
    // answer that can't be read may repeat it.
    console.error(
      "A map service gave no answer:",
      error instanceof SyntaxError ? error.name : String(error),
    );
    return undefined;
  }
}

/**
 * The pairs that have no road between them, by `legKey`, so that they are not
 * asked for each time a plan changes. Only as long as this server runs.
 */
const noRoad = new Set<string>();

/** Trips being looked up right now, and whether one changed since it began. */
const underWay = new Map<string, { isStale: boolean }>();

/**
 * Brings a trip's travel times up to date: finds on the map any plan whose
 * address is new or changed, then fetches any drive between plans that is
 * not known yet. Meant to run after a response has been sent. It never
 * throws, because a plan must save whether or not a map service is up. What
 * is left over gets another round or two, and the rest is picked up the next
 * time a plan changes.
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
  const map: Service = { asked: 0, failures: 0, hasMissed: false };
  const roads: Service = { asked: 0, failures: 0, hasMissed: false };
  let isMore = false;
  try {
    for (
      let round = 0;
      run.isStale || (isMore && round < MOST_ROUNDS);
      round++
    ) {
      run.isStale = false;
      map.hasMissed = false;
      roads.hasMissed = false;
      await findHome(spaceKey, map);
      const morePlans = await findPlans(spaceKey, tripId, map);
      const moreDrives = await fetchDrives(spaceKey, tripId, roads);
      isMore =
        (!isAway(map) && (morePlans || map.hasMissed)) ||
        (!isAway(roads) && (moreDrives || roads.hasMissed));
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
async function findHome(spaceKey: string, map: Service) {
  const client = db(spaceKey);
  const space: Space | null = unwrap(
    await client.from("spaces").select("*").maybeSingle(),
  );
  if (!space || space.home === space.home_located_as) return;
  const { home } = space;
  if (home !== null && isAway(map)) return;
  const point = home === null ? null : await ask(map, () => locate(home));
  if (point === undefined) return;
  unwrap(
    await client
      .from("spaces")
      .update({
        home_lat: point?.lat ?? null,
        home_lon: point?.lon ?? null,
        home_located_as: home,
      })
      .eq("id", space.id),
  );
}

/**
 * "Example Spa, 12 Pine Road, Example Town" without the spa. A booking has
 * the name of the place in front, and the map may only know the street.
 */
function withoutName(query: string): string | null {
  const [name, ...street] = query.split(/,\s*/);
  return !/^\d/.test(name) && /^\d+\w? \S/.test(street[0] ?? "")
    ? street.join(", ")
    : null;
}

/** Returns whether there are more to find than fit in one go. */
async function findPlans(
  spaceKey: string,
  tripId: string,
  map: Service,
): Promise<boolean> {
  const client = db(spaceKey);
  const [trips, stops, activities] = await Promise.all([
    client.from("trips").select("*").eq("id", tripId).then(unwrap),
    client.from("stops").select("*").eq("trip_id", tripId).then(unwrap),
    readActivities(spaceKey, tripId),
  ]);
  const trip = trips[0];
  if (!trip) return false;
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
  let isMore = false;
  const unanswered = new Set<string>();
  for (const activity of activities) {
    const query = wanted(activity);
    if (query === activity.located_as) continue;
    let point: Point | null | undefined = null;
    if (query !== null) {
      if (known.has(query)) {
        point = known.get(query) ?? null;
      } else {
        if (unanswered.has(query) || isAway(map)) continue;
        if (asked >= MOST_AT_ONCE) {
          isMore = true;
          continue;
        }
        asked += 1;
        point = await ask(map, () => locate(query));
        const street = withoutName(query);
        if (point === null && street) {
          asked += 1;
          point = await ask(map, () => locate(street));
        }
        if (point === undefined) {
          unanswered.add(query);
          continue;
        }
        known.set(query, point);
      }
    }
    // The search can take a while, and somebody may have picked the place by
    // hand meanwhile. Only a plan that still says what was read is written.
    let write = client
      .from("activities")
      .update({
        lat: point?.lat ?? null,
        lon: point?.lon ?? null,
        located_as: query,
      })
      .eq("id", activity.id);
    for (const column of ["location", "located_as"] as const) {
      const read = activity[column];
      write = read === null ? write.is(column, null) : write.eq(column, read);
    }
    unwrap(await write);
  }
  return isMore;
}

/** Returns whether there are more to fetch than fit in one go. */
async function fetchDrives(
  spaceKey: string,
  tripId: string,
  roads: Service,
): Promise<boolean> {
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
  if (!trip || activities.length === 0) return false;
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
  ].filter((leg) => !noRoad.has(legKey(leg.origin, leg.destination)));

  for (const leg of missing.slice(0, MOST_AT_ONCE)) {
    if (isAway(roads)) break;
    const found = await ask(roads, () =>
      drive(toPoint(leg.origin), toPoint(leg.destination)),
    );
    if (found === null) noRoad.add(legKey(leg.origin, leg.destination));
    if (!found) continue;
    unwrap(
      await client
        .from("travel_legs")
        .upsert({ ...leg, ...found, space_id }, { ignoreDuplicates: true }),
    );
  }
  return missing.length > MOST_AT_ONCE;
}
