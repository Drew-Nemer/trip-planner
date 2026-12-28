"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { SLOT_VALUES } from "@/features/outfits/garments";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { listPeople } from "@/features/spaces/queries";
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

type Placement = { bag: string | null; pocket: string | null };

const placement = z.object({
  bag: blankable(text(40)),
  pocket: blankable(text(40)),
});
const itemIds = z.array(id).min(1).max(500);

/** A pocket only means something inside a bag. */
function place(bag: string | null, pocket: string | null): Placement {
  const where = placement.parse({ bag, pocket });
  return { bag: where.bag, pocket: where.bag ? where.pocket : null };
}

const packedNow = (packed: boolean) => ({
  packed,
  packed_at: packed ? new Date().toISOString() : null,
});

/**
 * Files what was typed. Something already on that person's list is not
 * listed twice: a bigger number tops it up, and typing it into a bag moves
 * it there.
 */
async function add(
  spaceKey: string,
  tripId: string,
  who: string | null,
  input: string,
  where: Placement | null,
) {
  const typed = parseQuickAdd(input.slice(0, 2000));
  if (typed.length === 0) return;
  const trip = await getTrip(spaceKey, tripId);
  const owners =
    who === EACH_PERSON
      ? (await listPeople(spaceKey)).map((person) => person.id)
      : [who ? id.parse(who) : null];
  const client = db(spaceKey);
  const listed = unwrap(
    await client
      .from("packing_items")
      .select("id, name, quantity, person_id")
      .eq("trip_id", trip.id),
  );
  const keyOf = (name: string, personId: string | null) =>
    `${personId ?? ""}|${name.trim().toLowerCase()}`;
  const have = new Map(
    listed.map((row) => [keyOf(row.name, row.person_id), row]),
  );

  const fresh = [];
  const changes: { id: string; quantity?: number }[] = [];
  for (const person_id of owners) {
    for (const item of typed) {
      const key = keyOf(item.name, person_id);
      const match = have.get(key);
      if (!match) {
        fresh.push({
          ...item,
          ...where,
          category: guessCategory(item.name),
          person_id,
          trip_id: trip.id,
          space_id: trip.space_id,
        });
        // "Socks, socks" on one line is still one item.
        have.set(key, { id: "", person_id, ...item });
      } else if (match.id && (where || item.quantity > match.quantity)) {
        changes.push({
          id: match.id,
          quantity: item.quantity > match.quantity ? item.quantity : undefined,
        });
      }
    }
  }
  if (fresh.length > 0) {
    unwrap(await client.from("packing_items").insert(fresh));
  }
  await Promise.all(
    changes.map(async (change) =>
      unwrap(
        await client
          .from("packing_items")
          .update({
            ...where,
            ...(change.quantity ? { quantity: change.quantity } : {}),
          })
          .eq("id", change.id),
      ),
    ),
  );
  refresh();
}

/**
 * Adds whatever was typed in the add box, filing each item into a category.
 * `who` is a person, nobody (shared), or `EACH_PERSON` to give everyone
 * their own: one line of "wallet, ID" becomes a wallet and an ID each.
 */
export async function addPackingItems(
  spaceKey: string,
  tripId: string,
  who: string | null,
  input: string,
) {
  await add(spaceKey, tripId, who, input, null);
}

/** The add row at the end of a bag: what is typed goes straight into it. */
export async function addToBag(
  spaceKey: string,
  tripId: string,
  who: string | null,
  bag: string,
  input: string,
) {
  await add(spaceKey, tripId, who, input, place(bag, null));
}

const item = z.object({
  name: text(120),
  quantity: z.coerce.number().int().min(1).max(99),
  category: z.enum(PACKING_CATEGORY_VALUES),
  person_id: blankable(id),
  bag: blankable(text(40)),
  pocket: blankable(text(40)),
  size: blankable(text(20)),
  // Only sent for things that are worn.
  slot: blankable(z.enum(SLOT_VALUES)).optional(),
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
      .update({
        ...parsed.data,
        // A pocket only means something inside a bag.
        pocket: parsed.data.bag ? parsed.data.pocket : null,
      })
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

/**
 * Puts several things in a bag, and a pocket of it, in one go. A null bag
 * takes them out of whatever they were in.
 */
export async function moveItems(
  spaceKey: string,
  ids: string[],
  bag: string | null,
  pocket: string | null,
  alsoPacked: boolean,
) {
  unwrap(
    await db(spaceKey)
      .from("packing_items")
      .update({ ...place(bag, pocket), ...(alsoPacked ? packedNow(true) : {}) })
      .in("id", itemIds.parse(ids)),
  );
  refresh();
}

/** Ticks, or unticks, several things at once. */
export async function setPackedMany(
  spaceKey: string,
  ids: string[],
  packed: boolean,
) {
  unwrap(
    await db(spaceKey)
      .from("packing_items")
      .update(packedNow(packed))
      .in("id", itemIds.parse(ids)),
  );
  refresh();
}

const snapshot = z
  .array(
    z.object({
      id,
      bag: z.string().max(40).nullable(),
      pocket: z.string().max(40).nullable(),
      packed: z.boolean(),
    }),
  )
  .min(1)
  .max(500);

/** Undo: puts things back where they were, packed or not as they were. */
export async function restoreItems(
  spaceKey: string,
  before: {
    id: string;
    bag: string | null;
    pocket: string | null;
    packed: boolean;
  }[],
) {
  const client = db(spaceKey);
  // Things that shared a place go back in one write.
  const places = new Map<string, z.infer<typeof snapshot>>();
  for (const row of snapshot.parse(before)) {
    const key = JSON.stringify([row.bag, row.pocket, row.packed]);
    places.set(key, [...(places.get(key) ?? []), row]);
  }
  await Promise.all(
    [...places.values()].map(async (rows) =>
      unwrap(
        await client
          .from("packing_items")
          .update({
            bag: rows[0].bag,
            pocket: rows[0].pocket,
            ...packedNow(rows[0].packed),
          })
          .in(
            "id",
            rows.map((row) => row.id),
          ),
      ),
    ),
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
