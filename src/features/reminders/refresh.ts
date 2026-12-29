import "server-only";
import { buildItinerary } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { layOutRoute, legOn } from "@/features/stops/route";
import { getPlanTimings } from "@/features/travel/queries";
import { getSkyPlace } from "@/features/weather/forecast";
import { townFor } from "@/features/weather/town-for";
import { addDays } from "@/lib/dates";
import { db, unwrap } from "@/lib/db";
import { type Composed, composeReminders } from "./compose";
import { pushKeys } from "./keys";

/**
 * Writes down a trip's reminders again from its plans as they now stand, for
 * the database to send when they are due. A household with no phone asking
 * for them has none.
 *
 * Meant to run after a response has been sent. It never throws: a plan must
 * save whether or not its reminder could be worked out.
 */
export async function refreshReminders(spaceKey: string, tripId: string) {
  if (!pushKeys()) return;
  try {
    await rewrite(spaceKey, tripId);
  } catch (error) {
    console.error("Reminders could not be updated", error);
  }
}

/** Every trip that is on or still to come. */
export async function refreshAllReminders(spaceKey: string) {
  if (!pushKeys()) return;
  // A day's grace, for trips on the far side of the date line.
  const today = addDays(new Date().toISOString().slice(0, 10), -1);
  const trips = unwrap(
    await db(spaceKey).from("trips").select("id").gte("end_date", today),
  );
  for (const trip of trips) await refreshReminders(spaceKey, trip.id);
}

async function rewrite(spaceKey: string, tripId: string) {
  const client = db(spaceKey);
  const devices = unwrap(
    await client
      .from("push_devices")
      .select("time_zone")
      .is("gone_at", null)
      .order("seen_at", { ascending: false }),
  );
  if (devices.length === 0) return;

  const [trips, stops, activities, timings] = await Promise.all([
    client.from("trips").select("*").eq("id", tripId).then(unwrap),
    client.from("stops").select("*").eq("trip_id", tripId).then(unwrap),
    listActivities(spaceKey, tripId),
    getPlanTimings(spaceKey, tripId),
  ]);
  const trip = trips[0];
  if (!trip) return;

  const legs = layOutRoute(
    stops,
    buildItinerary(trip, activities).map(({ day }) => day),
  );
  const zones = new Map<string, string | null>();
  await Promise.all(
    legs.map(async ({ stop }) => {
      const place = await getSkyPlace(townFor(stop.place, activities));
      zones.set(stop.id, place?.timezone ?? null);
    }),
  );
  const onPhone = devices.find((device) => device.time_zone)?.time_zone ?? null;
  const wanted = composeReminders(activities, timings, (plan, timing) => {
    const stop = legOn(legs, plan.day)?.stop;
    const there = stop ? (zones.get(stop.id) ?? null) : null;
    // They set off from home by the clock at home.
    return timing.from === "home" ? (onPhone ?? there) : (there ?? onPhone);
  });

  await write(spaceKey, trip, wanted);
}

const keyOf = (row: { activity_id: string; kind: string }, at: Date) =>
  `${row.activity_id} ${row.kind} ${at.getTime()}`;

async function write(
  spaceKey: string,
  trip: { id: string; space_id: string },
  wanted: Composed[],
) {
  const client = db(spaceKey);
  const waiting = unwrap(
    await client
      .from("reminders")
      .select("id, activity_id, kind, send_at")
      .eq("trip_id", trip.id)
      .is("sent_at", null),
  );
  const keys = new Set(wanted.map((one) => keyOf(one, one.send_at)));
  const stale = waiting.filter(
    (row) => !keys.has(keyOf(row, new Date(row.send_at))),
  );
  if (stale.length > 0) {
    unwrap(
      await client
        .from("reminders")
        .delete()
        .in(
          "id",
          stale.map((row) => row.id),
        )
        .is("sent_at", null),
    );
  }
  // One whose moment has passed is not worth starting now: whoever just
  // changed the plan is looking at it.
  const now = Date.now();
  const ahead = wanted.filter((one) => one.send_at.getTime() > now);
  if (ahead.length === 0) return;
  unwrap(
    await client.from("reminders").upsert(
      ahead.map(({ day, send_at, useless_after, ...one }) => ({
        ...one,
        space_id: trip.space_id,
        trip_id: trip.id,
        send_at: send_at.toISOString(),
        useless_after: useless_after.toISOString(),
        path: `/t/${trip.id}?day=${day}`,
      })),
      { onConflict: "activity_id,kind,send_at" },
    ),
  );
}
