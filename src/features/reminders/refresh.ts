import "server-only";
import { addDays } from "@/lib/dates";
import { db, unwrap } from "@/lib/db";
import { type Composed, composeReminders } from "./compose";
import { pushKeys } from "./keys";
import { listPhones, zoneOnPhone } from "./phones";
import { readTripFacts } from "./trip-facts";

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
  const phones = await listPhones(spaceKey);
  if (phones.length === 0) return;
  const facts = await readTripFacts(spaceKey, tripId, zoneOnPhone(phones));
  if (!facts) return;
  // Two people can have a day each, so each is asked for. What both have is
  // written down once, and put in each one's words when it is sent.
  const wanted = new Map<string, Composed>();
  for (const who of new Set(phones.map(({ person_id }) => person_id))) {
    for (const one of composeReminders(facts, who)) {
      const key = keyOf(one, one.send_at);
      if (!wanted.has(key)) wanted.set(key, one);
    }
  }
  await write(spaceKey, facts.trip, [...wanted.values()]);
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
      ahead.map(({ send_at, useless_after, ...one }) => ({
        ...one,
        space_id: trip.space_id,
        trip_id: trip.id,
        send_at: send_at.toISOString(),
        useless_after: useless_after.toISOString(),
      })),
      { onConflict: "activity_id,kind,send_at" },
    ),
  );
}
