"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { guessCategory } from "@/features/packing/categories";
import { detailsFor, detailsOf } from "@/features/packing/details";
import { withWhom } from "@/features/packing/gift";
import { gotOnTrip, tickFor } from "@/features/packing/leg";
import { parseQuickAdd } from "@/features/packing/quick-add";
import { getTrip } from "@/features/trips/queries";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { day, id, text } from "@/lib/forms";
import type { LeavingDay } from "./check";
import { PLACE_KEYS } from "./places";
import { KINDS } from "./taps";
import { AGAIN } from "./tick-again";

const leavingDay = z.object({ day, kind: z.enum(KINDS) });

const newThing = z.object({
  text: text(300),
  as: z.enum(["souvenir", "morning", "spot"]),
  spot: z.enum(PLACE_KEYS).optional(),
});

/**
 * Adds what was typed while leaving. A souvenir is only on the list for going
 * home. Something for the morning stays out until then. Something found in a
 * room is in the bag already: it is added because it turned up. What is on the
 * list by that name is not added twice. Returns the ids of what is new, which
 * can be taken off again, and of what was there already.
 */
export async function addWhileLeaving(
  spaceKey: string,
  tripId: string,
  leaving: LeavingDay,
  thing: z.input<typeof newThing>,
): Promise<{ fresh: string[]; known: string[] }> {
  const { day: leave_on, kind } = leavingDay.parse({
    day: leaving.day,
    kind: leaving.kind,
  });
  const { text: typed, as, spot } = newThing.parse(thing);
  const trip = await getTrip(spaceKey, id.parse(tripId));
  const client = db(spaceKey);
  const ours = { trip_id: trip.id, space_id: trip.space_id };
  const souvenir = as === "souvenir";
  const isIn = as === "spot";
  const now = new Date().toISOString();

  const lines = parseQuickAdd(typed);
  const named = souvenir
    ? withWhom(lines)
    : lines.map((line) => ({ ...line, for: undefined }));
  const listed = souvenir
    ? []
    : unwrap(
        await client
          .from("packing_items")
          .select("id, name, category, details, packed, home")
          .eq("trip_id", trip.id)
          .eq("home_only", false)
          .order("created_at"),
      );
  // What a thing is, once it was added here. Away from home it came along.
  const state = {
    ...(souvenir
      ? gotOnTrip()
      : tickFor("out", kind === "start" ? isIn : true)),
    ...(kind === "home" && isIn ? tickFor("home", true) : {}),
  };
  const said = { last: as === "morning" ? (true as const) : undefined, spot };
  const known: typeof listed = [];
  const fresh = named.flatMap(({ for: whose, ...item }) => {
    const same = listed.filter(
      (one) => one.name.trim().toLowerCase() === item.name.trim().toLowerCase(),
    );
    // One charger was found, not both: the other is still to be looked for.
    const out = same.find((one) =>
      kind === "start" ? !one.packed : one.home === null,
    );
    known.push(...(isIn ? [out ?? same[0]].filter(Boolean) : same));
    if (same.length > 0) return [];
    const category = guessCategory(item.name);
    return [
      {
        ...item,
        ...ours,
        ...state,
        category,
        details: detailsFor(category, { ...said, for: whose ?? undefined }),
      },
    ];
  });

  const [added] = await Promise.all([
    fresh.length > 0
      ? client.from("packing_items").insert(fresh).select("id").then(unwrap)
      : [],
    ...known.map((one) =>
      client
        .from("packing_items")
        .update({
          ...state,
          details: detailsFor(one.category, {
            ...detailsOf(one),
            ...(spot ? { spot } : { last: true }),
          }),
        })
        .eq("id", one.id)
        .then(unwrap),
    ),
  ]);
  if (isIn && kind === "move") {
    unwrap(
      await client.from("leaving_ticks").upsert(
        [...added, ...known].map((one) => ({
          ...ours,
          leave_on,
          item_id: one.id,
        })),
        AGAIN,
      ),
    );
  }
  if (isIn && kind === "home" && trip.repacking_since === null) {
    unwrap(
      await client
        .from("trips")
        .update({ repacking_since: now })
        .eq("id", trip.id),
    );
  }
  refresh();
  const ids = (things: { id: string }[]) => things.map((one) => one.id);
  return { fresh: ids(added), known: ids(known) };
}

/** Says who a gift is for, or that it is for nobody in particular. */
export async function giveTo(
  spaceKey: string,
  itemId: string,
  whom: string | null,
) {
  const client = db(spaceKey);
  const gift = unwrapRow(
    await client
      .from("packing_items")
      .select("id, category, details")
      .eq("id", id.parse(itemId))
      .single(),
  );
  unwrap(
    await client
      .from("packing_items")
      .update({
        details: detailsFor(gift.category, {
          ...detailsOf(gift),
          for: text(40).nullable().parse(whom) ?? undefined,
        }),
      })
      .eq("id", gift.id),
  );
  refresh();
}
