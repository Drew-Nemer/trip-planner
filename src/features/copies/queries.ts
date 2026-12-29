import "server-only";
import { cache } from "react";
import { db, unwrap } from "@/lib/db";
import type { CopiedTrip, KeptCopy } from "./copy";

/** The kept copies, newest first, each with the trips that are in it. */
export const listCopies = cache(
  async (spaceKey: string): Promise<KeptCopy[]> => {
    const rows = unwrap(
      await db(spaceKey)
        .from("space_snapshots")
        // Only the trips out of each copy: a whole one is a lot to send. The
        // path is not something the client's types can read, so it is told.
        .select<string, { id: string; taken_at: string; trips: unknown }>(
          "id, taken_at, trips:data->tables->trips",
        )
        .order("taken_at", { ascending: false }),
    );
    return rows.map((copy) => ({
      ...copy,
      trips: ((copy.trips ?? []) as CopiedTrip[]).toSorted((a, b) =>
        a.start_date.localeCompare(b.start_date),
      ),
    }));
  },
);

/** Whether copies can be kept here: only once the database knows of them. */
export async function canKeepCopies(spaceKey: string): Promise<boolean> {
  const { error } = await db(spaceKey)
    .from("space_snapshots")
    .select("id")
    .limit(1);
  return !error;
}
