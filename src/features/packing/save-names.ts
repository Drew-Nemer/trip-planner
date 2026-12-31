import "server-only";
import { z } from "zod";
import {
  type BoxAnswer,
  type BoxMessage,
  MOST_KEPT,
} from "@/features/offline/box";
import { db, unwrap } from "@/lib/db";
import { id, text } from "@/lib/forms";
import type { NewName } from "./kept-names";
import { underName } from "./rename";

const millis = z.number().int().positive();
/** As long as the name of a thing can be. */
const name = text(120);

export const nameMessage: z.ZodType<BoxMessage<NewName>> = z.object({
  sentAt: millis,
  kept: z
    .array(
      z.object({
        value: z.object({
          itemId: id,
          name,
          from: z.array(z.string()).min(1).max(100),
        }),
        at: millis,
      }),
    )
    .min(1)
    .max(MOST_KEPT),
});

/**
 * Saves what things were called on a phone, maybe hours ago. Each only counts
 * while the thing still has the name that phone knew, so it never goes over
 * what someone else called it since. Saving the same ones again changes
 * nothing.
 */
export async function saveNames(
  spaceKey: string,
  { kept }: BoxMessage<NewName>,
): Promise<BoxAnswer> {
  const client = db(spaceKey);
  const names = new Map(kept.map(({ value }) => [value.itemId, value]));
  const items = unwrap(
    await client
      .from("packing_items")
      .select("id, name, category, slot, look, details")
      .in("id", [...names.keys()]),
  );
  // Few are ever renamed without signal, so one after the other will do.
  for (const item of items) {
    const named = names.get(item.id);
    if (!named?.from.includes(item.name) || named.name === item.name) continue;
    unwrap(
      await client
        .from("packing_items")
        .update(underName(item, named.name))
        .eq("id", item.id)
        .eq("name", item.name),
    );
  }
  return { saved: new Date().toISOString() };
}
