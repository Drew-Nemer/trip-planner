"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { guessCategory } from "@/features/packing/categories";
import { parseQuickAdd } from "@/features/packing/quick-add";
import { getTrip } from "@/features/trips/queries";
import type { PackingCategory } from "@/lib/database.types";
import { db, unwrap, unwrapRow } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  day,
  id,
  ok,
  parseForm,
  text,
} from "@/lib/forms";
import { SLOT_VALUES, type Slot, slotByName, slotTyped } from "./garments";
import { TIME_OF_DAY_VALUES } from "./when";

/**
 * Adds an outfit. Started from a plan, it is set to be worn for that plan. A
 * name is optional: without one it is called by its plan or its pieces.
 */
export async function addOutfit(
  spaceKey: string,
  tripId: string,
  activityId: string | null,
  personId: string | null,
  input: string,
) {
  const name = input.trim().slice(0, 80);
  const trip = await getTrip(spaceKey, tripId);
  const client = db(spaceKey);
  const created = unwrapRow(
    await client
      .from("outfits")
      .insert({
        name: name ? name[0].toUpperCase() + name.slice(1) : null,
        person_id: personId ? id.parse(personId) : null,
        trip_id: trip.id,
        space_id: trip.space_id,
      })
      .select("id")
      .single(),
  );
  if (activityId) {
    unwrap(
      await client.from("outfit_activities").insert({
        outfit_id: created.id,
        activity_id: id.parse(activityId),
        space_id: trip.space_id,
      }),
    );
  }
  refresh();
}

/** Says whether an outfit is worn for a plan. A plan can have any number. */
export async function setOutfitWorn(
  spaceKey: string,
  outfitId: string,
  activityId: string,
  worn: boolean,
) {
  const client = db(spaceKey);
  if (worn) {
    const outfit = unwrapRow(
      await client
        .from("outfits")
        .select("id, space_id")
        .eq("id", id.parse(outfitId))
        .single(),
    );
    unwrap(
      await client.from("outfit_activities").upsert(
        {
          outfit_id: outfit.id,
          activity_id: id.parse(activityId),
          space_id: outfit.space_id,
        },
        { ignoreDuplicates: true },
      ),
    );
  } else {
    unwrap(
      await client
        .from("outfit_activities")
        .delete()
        .eq("outfit_id", id.parse(outfitId))
        .eq("activity_id", id.parse(activityId)),
    );
  }
  refresh();
}

/**
 * Adds pieces to an outfit from one typed line. A piece already on the
 * wearer's packing list is reused; anything new is added to the packing
 * list first, so an outfit can never hold something that is not being packed.
 * `typedUnder` is the part of the outfit the line was typed under, used for a
 * new piece whose name does not say where it is worn.
 */
export async function addPieces(
  spaceKey: string,
  outfitId: string,
  input: string,
  typedUnder?: string,
) {
  const under = typedUnder ? z.enum(SLOT_VALUES).parse(typedUnder) : null;
  const typed = parseQuickAdd(input.slice(0, 500));
  if (typed.length === 0) return;
  const client = db(spaceKey);
  const outfit = unwrapRow(
    await client
      .from("outfits")
      .select("*")
      .eq("id", id.parse(outfitId))
      .single(),
  );
  const packed = unwrap(
    await client
      .from("packing_items")
      .select("id, name, person_id")
      .eq("trip_id", outfit.trip_id),
  );

  const pieceIds: string[] = [];
  for (const piece of typed) {
    const wanted = piece.name.toLowerCase();
    const sameName = packed.filter(
      (item) => item.name.toLowerCase() === wanted,
    );
    // Prefer the wearer's own item, then a shared one.
    const existing =
      sameName.find((item) => item.person_id === outfit.person_id) ??
      sameName.find((item) => item.person_id === null);
    if (existing) {
      pieceIds.push(existing.id);
      continue;
    }
    const goes = under && slotTyped(piece.name, under);
    const created = unwrapRow(
      await client
        .from("packing_items")
        .insert({
          ...piece,
          category: categoryUnder(guessCategory(piece.name), goes),
          slot: slotByName(piece.name) ? null : goes,
          person_id: outfit.person_id,
          trip_id: outfit.trip_id,
          space_id: outfit.space_id,
        })
        .select("id")
        .single(),
    );
    pieceIds.push(created.id);
  }

  unwrap(
    await client.from("outfit_items").upsert(
      [...new Set(pieceIds)].map((packing_item_id) => ({
        outfit_id: outfit.id,
        packing_item_id,
        space_id: outfit.space_id,
      })),
      { ignoreDuplicates: true },
    ),
  );
  refresh();
}

/**
 * The packing group for a piece typed under a part of the outfit. When its
 * name gives nothing away ("Docs"), the part does: shoes go with the shoes.
 */
function categoryUnder(
  guess: PackingCategory,
  under: Slot | null,
): PackingCategory {
  if (guess !== "other" || !under || under === "extra") return guess;
  if (under === "shoes" || under === "beauty") return under;
  if (under === "bag" || under === "accessory") return "accessories";
  return "clothing";
}

/** Puts a piece that is already being packed on an outfit, or takes it off. */
export async function setPieceWorn(
  spaceKey: string,
  outfitId: string,
  packingItemId: string,
  worn: boolean,
) {
  if (!worn) return removePiece(spaceKey, outfitId, packingItemId);
  const client = db(spaceKey);
  const outfit = unwrapRow(
    await client
      .from("outfits")
      .select("id, space_id")
      .eq("id", id.parse(outfitId))
      .single(),
  );
  unwrap(
    await client.from("outfit_items").upsert(
      {
        outfit_id: outfit.id,
        packing_item_id: id.parse(packingItemId),
        space_id: outfit.space_id,
      },
      { ignoreDuplicates: true },
    ),
  );
  refresh();
}

/**
 * Takes some pieces off an outfit and puts others on, as one step: what a
 * swipe through the rack does, and what Undo does.
 */
export async function swapPieces(
  spaceKey: string,
  outfitId: string,
  off: string[],
  on: string[],
) {
  const client = db(spaceKey);
  const outfit = unwrapRow(
    await client
      .from("outfits")
      .select("id, space_id")
      .eq("id", id.parse(outfitId))
      .single(),
  );
  const taken = z.array(id).max(50).parse(off);
  const added = z.array(id).max(50).parse(on);
  // On first, so a failure halfway leaves one piece too many and never none.
  if (added.length > 0) {
    unwrap(
      await client.from("outfit_items").upsert(
        added.map((itemId) => ({
          outfit_id: outfit.id,
          packing_item_id: itemId,
          space_id: outfit.space_id,
        })),
        { ignoreDuplicates: true },
      ),
    );
  }
  if (taken.length > 0) {
    unwrap(
      await client
        .from("outfit_items")
        .delete()
        .eq("outfit_id", outfit.id)
        .in("packing_item_id", taken),
    );
  }
  refresh();
}

export async function removePiece(
  spaceKey: string,
  outfitId: string,
  packingItemId: string,
) {
  unwrap(
    await db(spaceKey)
      .from("outfit_items")
      .delete()
      .eq("outfit_id", id.parse(outfitId))
      .eq("packing_item_id", id.parse(packingItemId)),
  );
  refresh();
}

const outfit = z.object({
  name: blankable(text(80)),
  person_id: blankable(id),
  day: blankable(day),
  time_of_day: blankable(z.enum(TIME_OF_DAY_VALUES)),
  styling: blankable(text(500)),
  inspo: blankable(text(2000)),
  notes: blankable(text(2000)),
});

export async function updateOutfit(
  spaceKey: string,
  outfitId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(outfit, formData);
  if ("failure" in parsed) return parsed.failure;
  const planIds = z.array(id).parse(formData.getAll("plans"));
  const client = db(spaceKey);
  const saved = unwrapRow(
    await client
      .from("outfits")
      .update(parsed.data)
      .eq("id", id.parse(outfitId))
      .select("id, space_id")
      .single(),
  );

  // Replace the outfit's plans with the ones ticked in the form.
  unwrap(
    await client.from("outfit_activities").delete().eq("outfit_id", saved.id),
  );
  if (planIds.length > 0) {
    unwrap(
      await client.from("outfit_activities").insert(
        planIds.map((activity_id) => ({
          outfit_id: saved.id,
          activity_id,
          space_id: saved.space_id,
        })),
      ),
    );
  }
  refresh();
  return ok;
}

export async function deleteOutfit(spaceKey: string, outfitId: string) {
  unwrap(
    await db(spaceKey).from("outfits").delete().eq("id", id.parse(outfitId)),
  );
  refresh();
}

/** Changes only the styling note: hair, lips, how it is worn. Blank clears it. */
export async function setStyling(
  spaceKey: string,
  outfitId: string,
  input: string,
) {
  const styling = input.trim().slice(0, 500);
  unwrap(
    await db(spaceKey)
      .from("outfits")
      .update({ styling: styling || null })
      .eq("id", id.parse(outfitId)),
  );
  refresh();
}
