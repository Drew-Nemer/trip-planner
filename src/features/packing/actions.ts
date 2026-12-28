"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getTrip } from "@/features/trips/queries";
import { db, unwrap } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  id,
  ok,
  parseForm,
  text,
} from "@/lib/forms";
import { guessCategory, PACKING_CATEGORY_VALUES } from "./categories";
import { parseQuickAdd } from "./quick-add";

/** Adds whatever was typed in the add box, filing each item into a category. */
export async function addPackingItems(
  spaceKey: string,
  tripId: string,
  personId: string | null,
  input: string,
) {
  const items = parseQuickAdd(input.slice(0, 2000));
  if (items.length === 0) return;
  const trip = await getTrip(spaceKey, tripId);
  unwrap(
    await db(spaceKey)
      .from("packing_items")
      .insert(
        items.map((item) => ({
          ...item,
          category: guessCategory(item.name),
          person_id: personId ? id.parse(personId) : null,
          trip_id: trip.id,
          space_id: trip.space_id,
        })),
      ),
  );
  refresh();
}

const item = z.object({
  name: text(120),
  quantity: z.coerce.number().int().min(1).max(99),
  category: z.enum(PACKING_CATEGORY_VALUES),
  person_id: blankable(id),
  bag: blankable(text(40)),
});

export async function updatePackingItem(
  spaceKey: string,
  itemId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(item, formData);
  if ("failure" in parsed) return parsed.failure;
  unwrap(
    await db(spaceKey)
      .from("packing_items")
      .update(parsed.data)
      .eq("id", id.parse(itemId)),
  );
  refresh();
  return ok;
}

export async function setPacked(
  spaceKey: string,
  itemId: string,
  packed: boolean,
) {
  unwrap(
    await db(spaceKey)
      .from("packing_items")
      .update({ packed, packed_at: packed ? new Date().toISOString() : null })
      .eq("id", id.parse(itemId)),
  );
  refresh();
}

/** Unchecks the whole list, ready to pack again for the trip home. */
export async function unpackAll(spaceKey: string, tripId: string) {
  unwrap(
    await db(spaceKey)
      .from("packing_items")
      .update({ packed: false, packed_at: null })
      .eq("trip_id", id.parse(tripId)),
  );
  refresh();
}

export async function deletePackingItem(spaceKey: string, itemId: string) {
  unwrap(
    await db(spaceKey)
      .from("packing_items")
      .delete()
      .eq("id", id.parse(itemId)),
  );
  refresh();
}
