"use server";

import { db, unwrap, unwrapRow } from "@/lib/db";
import { id, text } from "@/lib/forms";
import { refresh } from "@/lib/refresh";
import { readChanges } from "./croquis/details";
import { renamedPiece } from "./garments";

/**
 * Keeps what someone changed about a piece: how it is drawn, and the name
 * that now describes it. Both are kept with the piece itself, so they show in
 * every outfit it is worn in and in packing. A null look means it is drawn
 * just as its name says.
 */
export async function setPieceLook(
  spaceKey: string,
  packingItemId: string,
  { name, look }: { name: string; look: unknown },
) {
  const client = db(spaceKey);
  const itemId = id.parse(packingItemId);
  const item = unwrapRow(
    await client
      .from("packing_items")
      .select("name, category, slot, look")
      .eq("id", itemId)
      .single(),
  );
  const { name: called, slot } = renamedPiece(item, text(120).parse(name));
  unwrap(
    await client
      .from("packing_items")
      .update({ name: called, slot, look: readChanges(look) })
      .eq("id", itemId),
  );
  refresh();
}
