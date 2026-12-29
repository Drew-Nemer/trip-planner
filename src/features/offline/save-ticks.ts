import "server-only";
import { z } from "zod";
import { LEGS, tickFor } from "@/features/packing/leg";
import { db, unwrap } from "@/lib/db";
import { id } from "@/lib/forms";
import { MOST_TICKS, madeAt, type TickMessage } from "./ticks";

const millis = z.number().int().positive();

export const tickMessage: z.ZodType<TickMessage> = z.object({
  sentAt: millis,
  ticks: z
    .array(
      z.object({
        itemId: id,
        leg: z.enum(LEGS),
        packed: z.boolean(),
        at: millis,
      }),
    )
    .min(1)
    .max(MOST_TICKS),
});

/** Writes at a time, so a long evening's ticks don't all ask at once. */
const TOGETHER = 10;

/**
 * Saves ticks made on a phone, maybe hours ago. Each only counts if the thing
 * wasn't ticked or unticked since, by whoever, so the newest tick wins
 * whichever phone gets its signal back first. Saving the same ones again
 * changes nothing.
 *
 * Answers how far this clock is ahead of the phone's. A phone's clock can be
 * minutes off, and which of two phones came last only shows on one clock.
 */
export async function saveTicks(
  spaceKey: string,
  { sentAt, ticks }: TickMessage,
  now = Date.now(),
): Promise<number> {
  const ahead = now - sentAt;
  // What was ticked in one go is saved in one write.
  const writes = [
    ...Map.groupBy(ticks, ({ leg, packed, at }) =>
      [leg, packed, at].join(),
    ).values(),
  ];
  const client = db(spaceKey);
  for (let from = 0; from < writes.length; from += TOGETHER) {
    await Promise.all(
      writes.slice(from, from + TOGETHER).map(async (made) => {
        const { leg, packed, at } = made[0];
        const time = madeAt(at, ahead, now);
        const when = leg === "home" ? "home_at" : "packed_at";
        unwrap(
          await client
            .from("packing_items")
            .update(tickFor(leg, packed, time))
            .in(
              "id",
              made.map(({ itemId }) => itemId),
            )
            .or(`${when}.is.null,${when}.lte."${time}"`),
        );
      }),
    );
  }
  return ahead;
}
