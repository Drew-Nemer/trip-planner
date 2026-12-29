"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { tickFor } from "@/features/packing/leg";
import { getTrip } from "@/features/trips/queries";
import type { LeavingTick } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { day, id } from "@/lib/forms";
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
  const items = (ids: string[], values: ReturnType<typeof tickFor>) =>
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
    for (const packed of [true, false]) {
      const ids = saying(packed ? "in" : "out");
      if (ids.length > 0) {
        saves.push(items(ids, tickFor("out", packed)).then(unwrap));
      }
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
          .update({ home, home_at: home && now })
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
