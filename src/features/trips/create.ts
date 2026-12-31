import "server-only";
import { z } from "zod";
import { getSpace } from "@/features/spaces/queries";
import { daysBetween } from "@/lib/dates";
import { addOnce, db, unwrap } from "@/lib/db";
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
 * is sent. A form brings that id along by itself.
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
  const { name, start_date, end_date } = parsed.data;
  const { id } = await addOnce(
    as ?? parsed.as,
    (id) =>
      client.from("trips").insert({ ...parsed.data, id, space_id: space.id }),
    (id) =>
      client
        .from("trips")
        .select("id")
        .match({ id, name, start_date, end_date })
        .maybeSingle(),
  );
  if (stop.data.place) {
    unwrap(
      await client.from("stops").upsert(
        {
          id: idFrom(`first stop of ${id}`),
          place: stop.data.place,
          arrive_on: start_date,
          trip_id: id,
          space_id: space.id,
        },
        { ignoreDuplicates: true },
      ),
    );
  }
  return { trip: { id, start_date, end_date } };
}
