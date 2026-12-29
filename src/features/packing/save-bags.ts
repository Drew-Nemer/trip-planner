import "server-only";
import { z } from "zod";
import {
  type BoxAnswer,
  type BoxMessage,
  MOST_KEPT,
} from "@/features/offline/box";
import { db, unwrap } from "@/lib/db";
import { id, text } from "@/lib/forms";
import type { Put } from "./kept-bags";

const millis = z.number().int().positive();

export const bagMessage: z.ZodType<BoxMessage<Put>> = z.object({
  sentAt: millis,
  kept: z
    .array(
      z.object({
        value: z.object({
          tripId: id,
          itemId: id,
          bagId: id.nullable(),
          pocket: text(40).nullable(),
          from: z.array(id.nullable()).min(1).max(100),
        }),
        at: millis,
      }),
    )
    .min(1)
    .max(MOST_KEPT),
});

/** Writes at a time, so a long evening's packing doesn't all ask at once. */
const TOGETHER = 10;

/**
 * Saves where things were put on a phone, maybe hours ago. Each only counts
 * while the thing is still where that phone had it, so it never undoes what
 * someone else did since. What was put in a bag that was deleted or left at
 * home meanwhile stays where it is. Saving the same ones again changes nothing.
 */
export async function saveBags(
  spaceKey: string,
  { kept }: BoxMessage<Put>,
): Promise<BoxAnswer> {
  const client = db(spaceKey);
  const puts = kept.map(({ value }) => value);
  const wanted = [...new Set(puts.flatMap(({ bagId }) => bagId ?? []))];
  const [bags, coming] =
    wanted.length > 0
      ? await Promise.all([
          client.from("bags").select("id, name").in("id", wanted).then(unwrap),
          client
            .from("trip_bags")
            .select("trip_id, bag_id")
            .in("bag_id", wanted)
            .then(unwrap),
        ])
      : [[], []];
  // What was put somewhere in one go is saved in one write.
  const lots = [
    ...Map.groupBy(puts, ({ tripId, bagId, pocket, from }) =>
      JSON.stringify([tripId, bagId, pocket, from]),
    ).values(),
  ];
  const save = async (lot: Put[]) => {
    const [{ tripId, bagId, pocket, from }] = lot;
    const bag = bags.find((one) => one.id === bagId);
    const isComing = coming.some(
      (one) => one.trip_id === tripId && one.bag_id === bagId,
    );
    if (bagId && !(bag && isComing)) return;
    const places = from.map((place) =>
      place ? `bag_id.eq.${place}` : "bag_id.is.null",
    );
    unwrap(
      await client
        .from("packing_items")
        .update({
          bag_id: bagId,
          bag: bag?.name ?? null,
          pocket: bag ? pocket : null,
        })
        .eq("trip_id", tripId)
        .in(
          "id",
          lot.map(({ itemId }) => itemId),
        )
        .or(places.join()),
    );
  };
  for (let at = 0; at < lots.length; at += TOGETHER) {
    await Promise.all(lots.slice(at, at + TOGETHER).map(save));
  }
  return { saved: new Date().toISOString() };
}
