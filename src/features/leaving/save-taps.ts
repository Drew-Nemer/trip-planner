import "server-only";
import { z } from "zod";
import {
  type BoxAnswer,
  type BoxMessage,
  MOST_KEPT,
  madeAt,
} from "@/features/offline/box";
import { tickFor } from "@/features/packing/leg";
import type { LeavingTick, PackingItem } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { day, id } from "@/lib/forms";
import { HOME_ANSWERS, type LeavingChange } from "./change";
import { ANSWERS, type Answer } from "./check";
import { PLACE_KEYS } from "./places";
import { REACHED } from "./steps";
import {
  type CheckTap,
  changeOf,
  isReach,
  KINDS,
  type ReachTap,
  type Tap,
} from "./taps";

const on = { tripId: id, day, kind: z.enum(KINDS) };
const tap: z.ZodType<Tap> = z.union([
  z.object({
    tripId: id,
    day,
    planId: id,
    step: z.enum(REACHED),
    reached: z.boolean(),
  }),
  z.object({ ...on, place: z.enum(PLACE_KEYS), looked: z.boolean() }),
  z.object({ ...on, itemId: id, as: z.enum(ANSWERS) }),
  z.object({ ...on, packingHome: z.boolean() }),
]);
const millis = z.number().int().positive();

export const tapMessage: z.ZodType<BoxMessage<Tap>> = z.object({
  sentAt: millis,
  kept: z
    .array(z.object({ value: tap, at: millis }))
    .min(1)
    .max(MOST_KEPT),
});

/** Ticking what is ticked already is not a mistake: the other phone did it. */
export const AGAIN = {
  onConflict: "trip_id,leave_on,place,item_id,plan_id,step",
  ignoreDuplicates: true,
};

/** Writes at a time, so a morning's taps don't all ask at once. */
const TOGETHER = 6;

/**
 * Saves taps made at checkout, maybe hours ago. Each counts from when it was
 * made, so one never undoes what someone did since, whichever phone gets its
 * signal back first. Only a place or step someone took back since leaves no
 * trace, so that one is ticked again. Saving the same ones again changes
 * nothing.
 */
export async function saveTaps(
  spaceKey: string,
  { sentAt, kept }: BoxMessage<Tap>,
  now = Date.now(),
): Promise<BoxAnswer> {
  const ahead = now - sentAt;
  const taps = kept.map((one) => ({
    tap: one.value,
    time: madeAt(one, ahead, now),
  }));
  // What was said in one go is saved in one go.
  const lots = Map.groupBy(
    taps.flatMap(({ tap, time }) => (isReach(tap) ? [] : { tap, time })),
    ({ tap: { tripId, day, kind }, time }) =>
      [tripId, day, kind, time].join(" "),
  );
  const saves = [
    ...lots
      .values()
      .map((lot) => () => saveLot(spaceKey, lot.map(tapOf), lot[0].time)),
    ...taps.flatMap(({ tap, time }) =>
      isReach(tap) ? () => saveReach(spaceKey, tap, time) : [],
    ),
  ];
  for (let from = 0; from < saves.length; from += TOGETHER) {
    await Promise.all(saves.slice(from, from + TOGETHER).map((save) => save()));
  }
  return { saved: new Date().toISOString() };
}

const tapOf = ({ tap }: { tap: CheckTap }) => tap;

/** Saves how far they are with a plan. One deleted since has no steps. */
async function saveReach(
  spaceKey: string,
  { tripId: trip_id, day: leave_on, planId: plan_id, step, reached }: ReachTap,
  time: string,
) {
  const client = db(spaceKey);
  const row = { trip_id, leave_on, plan_id, step };
  if (!reached) {
    unwrap(
      await client
        .from("leaving_ticks")
        .delete()
        .match(row)
        .lte("created_at", time),
    );
    return;
  }
  const plans = unwrap(
    await client
      .from("activities")
      .select("space_id")
      .match({ trip_id, id: plan_id }),
  );
  if (plans.length === 0) return;
  unwrap(
    await client.from("leaving_ticks").upsert(
      plans.map(({ space_id }) => ({ ...row, space_id, created_at: time })),
      AGAIN,
    ),
  );
}

/**
 * Saves where things are and which places were looked at. Things go to the same
 * ticks Packing uses for leaving home and going home; a move in the middle of
 * a trip keeps them for that day only.
 */
async function saveLot(spaceKey: string, taps: CheckTap[], time: string) {
  const [{ tripId, day: leave_on, kind }] = taps;
  const {
    looked = [],
    again = [],
    answers = [],
    packingHome,
  }: LeavingChange = changeOf(taps);
  const client = db(spaceKey);
  const [trip] = unwrap(
    await client.from("trips").select("id, space_id").eq("id", tripId),
  );
  // It was deleted meanwhile, and its ticks with it.
  if (!trip) return;
  const saying = (...which: Answer[]) =>
    answers.filter(({ as }) => which.includes(as)).map((one) => one.id);

  const add = async (rows: Partial<Pick<LeavingTick, "place" | "item_id">>[]) =>
    rows.length > 0 &&
    unwrap(
      await client.from("leaving_ticks").upsert(
        rows.map((row) => ({
          ...row,
          trip_id: trip.id,
          space_id: trip.space_id,
          leave_on,
          created_at: time,
        })),
        AGAIN,
      ),
    );
  const drop = async (column: "place" | "item_id", which: string[]) =>
    which.length > 0 &&
    unwrap(
      await client
        .from("leaving_ticks")
        .delete()
        .eq("trip_id", trip.id)
        .eq("leave_on", leave_on)
        .in(column, which)
        .lte("created_at", time),
    );
  /** Changes things, unless their tick of that kind is newer than this. */
  const change = async (
    ids: string[],
    values: Partial<PackingItem>,
    tick: "packed_at" | "home_at",
    was?: NonNullable<PackingItem["home"]>[],
  ) => {
    if (ids.length === 0) return;
    const items = client
      .from("packing_items")
      .update(values)
      .eq("trip_id", trip.id)
      .in("id", ids)
      .or(`${tick}.is.null,${tick}.lte."${time}"`);
    unwrap(await (was ? items.in("home", was) : items));
  };
  /** What is in the bag for this day. Things deleted since have no tick. */
  const addThings = async (ids: string[]) => {
    if (ids.length === 0) return;
    const there = unwrap(
      await client
        .from("packing_items")
        .select("id")
        .eq("trip_id", trip.id)
        .in("id", ids),
    );
    await add(there.map((item) => ({ item_id: item.id })));
  };

  const saves: Promise<unknown>[] = [
    add(looked.map((place) => ({ place }))),
    drop("place", again),
  ];
  if (kind === "start") {
    const here = saying("in", "out");
    const left = { home: "left" as const, home_at: time };
    saves.push(
      change(saying("in"), tickFor("out", true, time), "packed_at"),
      change(saying("out"), tickFor("out", false, time), "packed_at"),
      change(
        saying("left"),
        { ...tickFor("out", false, time), ...left },
        "packed_at",
      ),
      // It is coming after all.
      change(here, { home: null, home_at: time }, "home_at", ["left"]),
    );
  } else {
    if (kind === "move") {
      saves.push(
        addThings(saying("in")),
        drop("item_id", saying("out", "used_up", "left")),
        // It turned up after all. Its other answers are not this day's.
        change(saying("in", "out"), tickFor("home", false, time), "home_at", [
          "used_up",
          "left",
        ]),
      );
    }
    const onThing: Answer[] =
      kind === "move"
        ? ["used_up", "left"]
        : ["in", "out", "used_up", "left", "worn"];
    for (const as of onThing) {
      const values = { home: HOME_ANSWERS[as], home_at: time };
      saves.push(change(saying(as), values, "home_at"));
    }
  }
  if (packingHome !== undefined) {
    saves.push(
      Promise.resolve(
        client
          .from("trips")
          .update({ repacking_since: packingHome ? time : null })
          .eq("id", trip.id)
          // Unless somebody started packing to go home since.
          .or(`repacking_since.is.null,repacking_since.lte."${time}"`)
          .then(unwrap),
      ),
    );
  }
  await Promise.all(saves);
}
