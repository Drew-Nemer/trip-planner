"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { guessCategory } from "@/features/packing/categories";
import { detailsFor, detailsOf } from "@/features/packing/details";
import { withWhom } from "@/features/packing/gift";
import { gotOnTrip, tickFor } from "@/features/packing/leg";
import { parseQuickAdd } from "@/features/packing/quick-add";
import { getTrip } from "@/features/trips/queries";
import type { LeavingTick, PackingItem } from "@/lib/database.types";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { day, id, text } from "@/lib/forms";
import { HOME_ANSWERS, type LeavingChange } from "./change";
import type { Answer, LeavingDay } from "./check";
import { PLACE_KEYS } from "./places";
import { STEP_KEYS, type Step } from "./steps";

const leavingDay = z.object({ day, kind: z.enum(["start", "move", "home"]) });
const places = z.array(z.enum(PLACE_KEYS)).max(PLACE_KEYS.length);
const change = z.object({
  looked: places.default([]),
  again: places.default([]),
  answers: z
    .array(
      z.object({
        id,
        as: z.enum(["in", "out", "used_up", "left", "worn"]),
      }),
    )
    .max(1000)
    .default([]),
  packingHome: z.boolean().optional(),
});

/** Ticking what is ticked already is not a mistake: the other phone did it. */
const AGAIN = {
  onConflict: "trip_id,leave_on,place,item_id,plan_id,step",
  ignoreDuplicates: true,
};

type NewTick = Partial<Pick<LeavingTick, "place" | "item_id">>;

/**
 * Saves one tap on the check: the places looked at and where each thing now
 * is. Things go to the same ticks Packing uses for leaving home and going
 * home; a move in the middle of a trip keeps them for that day only.
 */
export async function saveLeaving(
  spaceKey: string,
  tripId: string,
  leaving: LeavingDay,
  changes: LeavingChange,
) {
  const { day: leave_on, kind } = leavingDay.parse({
    day: leaving.day,
    kind: leaving.kind,
  });
  const { looked, again, answers, packingHome } = change.parse(changes);
  const trip = await getTrip(spaceKey, id.parse(tripId));
  const client = db(spaceKey);
  const saying = (...which: Answer[]) =>
    answers.filter(({ as }) => which.includes(as)).map((one) => one.id);

  const add = async (rows: NewTick[]) => {
    if (rows.length === 0) return;
    const same = { trip_id: trip.id, space_id: trip.space_id, leave_on };
    unwrap(
      await client.from("leaving_ticks").upsert(
        rows.map((row) => ({ ...row, ...same })),
        AGAIN,
      ),
    );
  };
  const drop = async (column: "place" | "item_id", which: string[]) => {
    if (which.length === 0) return;
    unwrap(
      await client
        .from("leaving_ticks")
        .delete()
        .eq("trip_id", trip.id)
        .eq("leave_on", leave_on)
        .in(column, which),
    );
  };
  const items = (ids: string[], values: Partial<PackingItem>) =>
    client
      .from("packing_items")
      .update(values)
      .eq("trip_id", trip.id)
      .in("id", ids);

  const saves: PromiseLike<unknown>[] = [
    add(looked.map((place) => ({ place }))),
    drop("place", again),
  ];
  if (kind === "start") {
    for (const as of ["in", "out", "left"] as const) {
      const ids = saying(as);
      if (ids.length === 0) continue;
      const ticked = tickFor("out", as === "in");
      saves.push(
        as === "left"
          ? items(ids, { ...ticked, home: "left" }).then(unwrap)
          : Promise.all([
              items(ids, ticked).then(unwrap),
              // It is coming after all.
              items(ids, { home: null }).eq("home", "left").then(unwrap),
            ]),
      );
    }
  } else {
    const now = new Date().toISOString();
    if (kind === "move") {
      const here = saying("in", "out");
      saves.push(
        add(saying("in").map((item_id) => ({ item_id }))),
        drop("item_id", saying("out", "used_up", "left")),
      );
      if (here.length > 0) {
        // It turned up after all. Its other answers are not this day's.
        saves.push(
          items(here, tickFor("home", false))
            .in("home", ["used_up", "left"])
            .then(unwrap),
        );
      }
    }
    const onThing: Answer[] =
      kind === "move"
        ? ["used_up", "left"]
        : ["in", "out", "used_up", "left", "worn"];
    for (const as of onThing) {
      const ids = saying(as);
      if (ids.length === 0) continue;
      const home = HOME_ANSWERS[as];
      saves.push(
        client
          .from("packing_items")
          .update({ home, home_at: now })
          .eq("trip_id", trip.id)
          .in("id", ids)
          .then(unwrap),
      );
    }
    if (packingHome !== undefined) {
      saves.push(
        client
          .from("trips")
          .update({ repacking_since: packingHome ? now : null })
          .eq("id", trip.id)
          .then(unwrap),
      );
    }
  }
  await Promise.all(saves);
  refresh();
}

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
          .select("id, name, category, details")
          .eq("trip_id", trip.id)
          .eq("home_only", false),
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
    known.push(...same);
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

/** Says a point of the journey was reached, or takes that back. */
export async function reachStep(
  spaceKey: string,
  tripId: string,
  on: { day: string; planId: string },
  step: Step,
  reached: boolean,
) {
  const trip = await getTrip(spaceKey, id.parse(tripId));
  const tick = {
    leave_on: day.parse(on.day),
    plan_id: id.parse(on.planId),
    step: z.enum(STEP_KEYS).parse(step),
  };
  const ticks = db(spaceKey).from("leaving_ticks");
  unwrap(
    reached
      ? await ticks.upsert(
          { ...tick, trip_id: trip.id, space_id: trip.space_id },
          AGAIN,
        )
      : await ticks.delete().match({ ...tick, trip_id: trip.id }),
  );
  refresh();
}
