"use server";

import { refresh } from "next/cache";
import { db, unwrap } from "@/lib/db";
import { id } from "@/lib/forms";
import { readChanges } from "./croquis/details";

/**
 * Keeps what someone changed about how a piece is drawn. It is kept with the
 * piece itself, so it shows in every outfit it is worn in and in packing.
 * Null goes back to what the name says.
 */
export async function setPieceLook(
  spaceKey: string,
  packingItemId: string,
  changes: unknown,
) {
  unwrap(
    await db(spaceKey)
      .from("packing_items")
      .update({ look: readChanges(changes) })
      .eq("id", id.parse(packingItemId)),
  );
  refresh();
}
