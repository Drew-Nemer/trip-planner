"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { readScene } from "@/features/pictures/scene-names";
import { locateTrip } from "@/features/travel/locate-trip";
import { getTrip } from "@/features/trips/queries";
import type { Stop } from "@/lib/database.types";
import { addOnce, db, unwrap } from "@/lib/db";
import {
  day,
  deletedMeanwhile,
  type Failure,
  id,
  parseForm,
  text,
} from "@/lib/forms";

const stop = z.object({ place: text(120), arrive_on: day });

type Dates = { start_date: string; end_date: string };

/** What a stop changed, for taking it back. */
export type StopSaved =
  | {
      ok: true;
      /** The trip's days, when the stop made the trip longer. */
      longer: { was: Dates; is: Dates } | null;
      /** The stop, and what it was before. Null when it is new. */
      stop: { id: string; was: { place: string; arrive_on: string } | null };
    }
  | Failure;

/**
 * Stretches the trip to take in a stop's arrival day, so adding "Paris, from
 * the 12th" to a trip that ended on the 10th just makes the trip longer.
 */
async function stretchTrip(spaceKey: string, tripId: string, arriveOn: string) {
  const { id, start_date, end_date } = await getTrip(spaceKey, tripId);
  if (arriveOn >= start_date && arriveOn <= end_date) return null;
  const is = {
    start_date: arriveOn < start_date ? arriveOn : start_date,
    end_date: arriveOn > end_date ? arriveOn : end_date,
  };
  unwrap(await db(spaceKey).from("trips").update(is).eq("id", id));
  return { was: { start_date, end_date }, is };
}

export async function addStop(
  spaceKey: string,
  tripId: string,
  formData: FormData,
): Promise<StopSaved> {
  const parsed = parseForm(stop, formData);
  if ("failure" in parsed) return parsed.failure;
  const trip = await getTrip(spaceKey, tripId);
  const row = { ...parsed.data, trip_id: trip.id };
  const stops = () => db(spaceKey).from("stops");
  const added = await addOnce(
    parsed.as,
    (id) => stops().insert({ ...row, id, space_id: trip.space_id }),
    (id) =>
      stops()
        .select("id")
        .match({ ...row, id })
        .maybeSingle(),
  );
  const longer = await stretchTrip(spaceKey, trip.id, parsed.data.arrive_on);
  // Plans are looked up by name in their stop's town, so a new stop moves them.
  after(() => locateTrip(spaceKey, trip.id));
  refresh();
  return { ok: true, longer, stop: { id: added.id, was: null } };
}

export async function updateStop(
  spaceKey: string,
  stopId: string,
  formData: FormData,
): Promise<StopSaved> {
  const parsed = parseForm(stop, formData);
  if ("failure" in parsed) return parsed.failure;
  const client = db(spaceKey);
  const [was] = unwrap(
    await client
      .from("stops")
      .select("trip_id, place, arrive_on")
      .eq("id", id.parse(stopId)),
  );
  if (!was) return deletedMeanwhile("stop");
  const { trip_id, ...before } = was;
  const changed: StopSaved = {
    ok: true,
    longer: null,
    stop: { id: stopId, was: before },
  };
  if (!parsed.changes) return changed;
  unwrap(await client.from("stops").update(parsed.changes).eq("id", stopId));
  const { arrive_on } = { ...before, ...parsed.changes };
  changed.longer = await stretchTrip(spaceKey, trip_id, arrive_on);
  after(() => locateTrip(spaceKey, trip_id));
  refresh();
  return changed;
}

const saved = z.object({
  longer: z.object({
    was: z.object({ start_date: day, end_date: day }),
    is: z.object({ start_date: day, end_date: day }),
  }),
  stop: z.object({ id, was: stop.nullable() }),
});

/** Takes back a stop that made the trip longer, and the days it added. */
export async function undoStop(
  spaceKey: string,
  tripId: string,
  change: z.input<typeof saved>,
) {
  const { longer, stop: changed } = saved.parse(change);
  const client = db(spaceKey);
  const stops = client.from("stops");
  unwrap(
    changed.was
      ? await stops.update(changed.was).eq("id", changed.id)
      : await stops.delete().eq("id", changed.id),
  );
  // Only the days this stop set: someone may have changed them since.
  unwrap(
    await client
      .from("trips")
      .update(longer.was)
      .eq("id", id.parse(tripId))
      .eq("start_date", longer.is.start_date)
      .eq("end_date", longer.is.end_date),
  );
  after(() => locateTrip(spaceKey, tripId));
  refresh();
}

/** Hands back what it removed, so `restoreStop` can undo it. */
export async function deleteStop(
  spaceKey: string,
  stopId: string,
): Promise<Stop | null> {
  const [removed] = unwrap(
    await db(spaceKey)
      .from("stops")
      .delete()
      .eq("id", id.parse(stopId))
      .select(),
  );
  refresh();
  return removed ?? null;
}

/** Undo: the stop comes back as it was. */
export async function restoreStop(spaceKey: string, removed: Stop | null) {
  if (!removed) return;
  const trip = await getTrip(spaceKey, id.parse(removed.trip_id));
  unwrap(
    await db(spaceKey)
      .from("stops")
      .upsert({
        ...stop.parse(removed),
        scenery: readScene(removed.scenery),
        id: id.parse(removed.id),
        trip_id: trip.id,
        space_id: trip.space_id,
      }),
  );
  refresh();
}
