import "server-only";
import { z } from "zod";
import { getSpace } from "@/features/spaces/queries";
import { daysBetween } from "@/lib/dates";
import { db, TAKEN, unwrap, unwrapRow } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  day,
  parseForm,
  text,
} from "@/lib/forms";
import { idFrom } from "@/lib/id-from";

/** What a trip's own form sends, for a new one and for a change. */
export const tripForm = z
  .object({
    name: text(80),
    start_date: day,
    end_date: day,
    // Only on the edit form; a new trip starts with no notes and the usual 45
    // minutes.
    notes: blankable(text(2000)).optional(),
    get_ready_minutes: z.coerce.number().int().min(0).max(240).optional(),
  })
  .refine((value) => value.end_date >= value.start_date, {
    path: ["end_date"],
    message: "The trip can't end before it starts",
  })
  // Every day is drawn, so a slip in the year ("2037") would stall the app.
  .refine((value) => daysBetween(value.start_date, value.end_date) <= 366, {
    path: ["end_date"],
    message: "That is more than a year. Is the year right?",
  });

/** A new trip can name its first stop; more are added from the plan. */
const firstStop = z.object({ place: blankable(text(120)) });

type NewTrip = { id: string; start_date: string; end_date: string };

/**
 * Saves a new trip with its first stop, or says what is wrong with it. Under
 * an id made on the phone (see `sendOnce`) it is saved once, however often it
 * is sent.
 */
export async function insertTrip(
  spaceKey: string,
  formData: FormData,
  as: string | null = null,
): Promise<{ trip: NewTrip } | { failure: ActionResult }> {
  const parsed = parseForm(tripForm, formData);
  if ("failure" in parsed) return parsed;
  const stop = parseForm(firstStop, formData);
  if ("failure" in stop) return stop;
  const space = await getSpace(spaceKey);
  const client = db(spaceKey);
  const row = { ...parsed.data, space_id: space.id };
  const insert = (trip: typeof row & { id?: string }) =>
    client
      .from("trips")
      .insert(trip)
      .select("id, start_date, end_date")
      .single();
  const first = await insert({ ...row, ...(as && { id: as }) });
  const trip =
    as && first.error?.code === TAKEN
      ? ((await asSent(spaceKey, as, row)) ?? unwrapRow(await insert(row)))
      : unwrapRow(first);
  if (stop.data.place) {
    unwrap(
      await client.from("stops").upsert(
        {
          id: idFrom(`first stop of ${trip.id}`),
          place: stop.data.place,
          arrive_on: trip.start_date,
          trip_id: trip.id,
          space_id: space.id,
        },
        { ignoreDuplicates: true },
      ),
    );
  }
  return { trip };
}

/** The trip that is there under this id, if it is still what was sent. */
async function asSent(
  spaceKey: string,
  id: string,
  sent: { name: string; start_date: string; end_date: string },
): Promise<NewTrip | null> {
  return unwrap(
    await db(spaceKey)
      .from("trips")
      .select("id, start_date, end_date")
      .match({
        id,
        name: sent.name,
        start_date: sent.start_date,
        end_date: sent.end_date,
      })
      .maybeSingle(),
  );
}
