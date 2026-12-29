"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { guessCategory } from "@/features/packing/categories";
import { parseQuickAdd } from "@/features/packing/quick-add";
import { getTrip } from "@/features/trips/queries";
import type { PackingCategory } from "@/lib/database.types";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { day, id } from "@/lib/forms";
import {
  type Choices,
  keepBoth,
  MAX_CHOICES,
  makeFirst,
  removeChoice,
  swapIn,
} from "./choices";
import { SLOT_VALUES, type Slot, slotByName, slotTyped } from "./garments";
import { partOf } from "./place";
import { changeChoices } from "./save-choices";
import { apart } from "./sets";

/**
 * The choice a change is for, as the screen sends it. None means all of them,
 * which for an ordinary outfit is the only one.
 */
const choiceNumber = z.number().int().min(1).max(MAX_CHOICES);
const pieceIds = z.array(id).max(50);

/** What a new outfit is for: a plan, a place in a day, or nothing yet. */
export type OutfitFor = string | { day: string; place: number } | null;

/**
 * Adds an outfit. Started from a plan, it is set to be worn for that plan. A
 * name is optional: without one it is called by its plan or its pieces.
 */
export async function addOutfit(
  spaceKey: string,
  tripId: string,
  wornFor: OutfitFor,
  personId: string | null,
  input: string,
): Promise<string> {
  const name = input.trim().slice(0, 80);
  const activityId = typeof wornFor === "string" ? id.parse(wornFor) : null;
  const trip = await getTrip(spaceKey, tripId);
  const client = db(spaceKey);
  const created = unwrapRow(
    await client
      .from("outfits")
      .insert({
        name: name ? name[0].toUpperCase() + name.slice(1) : null,
        person_id: personId ? id.parse(personId) : null,
        ...(wornFor && typeof wornFor === "object"
          ? inDay(wornFor.day, wornFor.place)
          : {}),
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
        activity_id: activityId,
        space_id: trip.space_id,
      }),
    );
  }
  refresh();
  return created.id;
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
 * new piece whose name does not say where it is worn. With a choice named,
 * only that one gets them. Returns the pieces that are new, for Undo.
 */
export async function addPieces(
  spaceKey: string,
  outfitId: string,
  input: string,
  typedUnder?: string,
  choice: number | null = null,
): Promise<string[]> {
  const under = typedUnder ? z.enum(SLOT_VALUES).parse(typedUnder) : null;
  const typed = parseQuickAdd(input.slice(0, 500));
  if (typed.length === 0) return [];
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

  // The wearer's own item, or else a shared one.
  const packedAs = (name: string) => {
    const sameName = packed.filter(
      (item) => item.name.toLowerCase() === name.toLowerCase(),
    );
    return (
      sameName.find((item) => item.person_id === outfit.person_id) ??
      sameName.find((item) => item.person_id === null)
    );
  };
  // A new suit is packed as its jacket and trousers. One that is on the list
  // as a suit stays one.
  const pieces = typed.flatMap((piece) =>
    packedAs(piece.name)
      ? [piece]
      : apart(piece.name).map((name) => ({ ...piece, name })),
  );

  const wearing: string[] = [];
  const made: string[] = [];
  for (const piece of pieces) {
    const existing = packedAs(piece.name);
    if (existing) {
      wearing.push(existing.id);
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
    wearing.push(created.id);
    made.push(created.id);
  }

  const where = choiceNumber.nullable().parse(choice);
  await changeChoices(client, outfit.id, (now) =>
    swapIn(now, where, [], wearing),
  );
  refresh();
  return made;
}

/**
 * Undo for typing a new piece: it goes off the packing list again. One that
 * has been packed since, or is in another look too, stays.
 */
export async function forgetPieces(
  spaceKey: string,
  outfitId: string,
  ids: string[],
) {
  const made = pieceIds.parse(ids);
  const client = db(spaceKey);
  const elsewhere = unwrap(
    await client
      .from("outfit_items")
      .select("packing_item_id")
      .in("packing_item_id", made)
      .neq("outfit_id", id.parse(outfitId)),
  ).map((link) => link.packing_item_id);
  const unused = made.filter((each) => !elsewhere.includes(each));
  if (unused.length > 0) {
    unwrap(
      await client
        .from("packing_items")
        .delete()
        .in("id", unused)
        .eq("packed", false),
    );
  }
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
  choice: number | null = null,
) {
  await swapPieces(
    spaceKey,
    outfitId,
    worn ? [] : [packingItemId],
    worn ? [packingItemId] : [],
    choice,
  );
}

/**
 * Takes some pieces off an outfit and puts others on, as one step: what a
 * swipe through the rack does, and what Undo does. With a choice named, the
 * others keep what they wear.
 */
export async function swapPieces(
  spaceKey: string,
  outfitId: string,
  off: string[],
  on: string[],
  choice: number | null = null,
) {
  const taken = pieceIds.parse(off);
  const added = pieceIds.parse(on);
  const where = choiceNumber.nullable().parse(choice);
  await changeChoices(db(spaceKey), id.parse(outfitId), (now) =>
    swapIn(now, where, taken, added),
  );
  refresh();
}

/**
 * "Keep both", after a swap has been saved: the choice on screen gets back
 * what came off, and the look with the swap becomes the next choice. Returns
 * how it was, for `restoreChoices`.
 */
export async function keepBothChoices(
  spaceKey: string,
  outfitId: string,
  choice: number,
  off: string[],
  on: string[],
): Promise<Choices> {
  const taken = pieceIds.parse(off);
  const added = pieceIds.parse(on);
  const where = choiceNumber.parse(choice);
  const before = await changeChoices(db(spaceKey), id.parse(outfitId), (now) =>
    keepBoth(now, where, taken, added),
  );
  refresh();
  return before;
}

/** "Make this A." Returns how it was, for `restoreChoices`. */
export async function makeChoiceFirst(
  spaceKey: string,
  outfitId: string,
  choice: number,
): Promise<Choices> {
  const where = choiceNumber.parse(choice);
  const before = await changeChoices(db(spaceKey), id.parse(outfitId), (now) =>
    makeFirst(now, where),
  );
  refresh();
  return before;
}

/**
 * Takes a choice away. What only it wore stays on the packing list. Returns
 * how it was, for `restoreChoices`.
 */
export async function removeOutfitChoice(
  spaceKey: string,
  outfitId: string,
  choice: number,
): Promise<Choices> {
  const where = choiceNumber.parse(choice);
  const before = await changeChoices(db(spaceKey), id.parse(outfitId), (now) =>
    removeChoice(now, where),
  );
  refresh();
  return before;
}

const choices = z.object({
  count: choiceNumber,
  chosen: choiceNumber.nullable(),
  pieces: z
    .array(
      z.object({
        packing_item_id: id,
        choices: z.array(choiceNumber).min(1).max(2).nullable(),
      }),
    )
    .max(200),
});

/** Undo for the steps above: puts an outfit's choices back as they were. */
export async function restoreChoices(
  spaceKey: string,
  outfitId: string,
  before: Choices,
) {
  const back = choices.parse(before);
  await changeChoices(db(spaceKey), id.parse(outfitId), () => back);
  refresh();
}

/**
 * Gives an outfit a place in a day, for one that has no plan with a time. It
 * leaves its plans alone.
 */
export async function placeOutfit(
  spaceKey: string,
  outfitId: string,
  onDay: string,
  place: number,
) {
  unwrap(
    await db(spaceKey)
      .from("outfits")
      .update(inDay(onDay, place))
      .eq("id", id.parse(outfitId)),
  );
  refresh();
}

/** What changes when a look is carried to another shelf or hanger. */
const move = z.object({
  /** The plans it is worn to from now on, and no longer. */
  on: z.array(id).max(50),
  off: z.array(id).max(50),
  /** Its own day and place, or null to leave them. */
  own: z
    .object({ day: day.nullable(), place: z.number().nullable() })
    .nullable(),
});

/**
 * Moves a look to another day, another place in its day, or another plan. It
 * is taken off the old plan last: if the signal goes halfway, it is worn
 * twice instead of nowhere.
 */
export async function moveLook(
  spaceKey: string,
  outfitId: string,
  to: z.infer<typeof move>,
) {
  const look = id.parse(outfitId);
  const { on, off, own } = move.parse(to);
  const client = db(spaceKey);
  const outfit = unwrapRow(
    await client.from("outfits").select("id, space_id").eq("id", look).single(),
  );
  if (own) {
    const place =
      own.day !== null && own.place !== null
        ? inDay(own.day, own.place)
        : { day: null, day_place: null, time_of_day: null };
    unwrap(await client.from("outfits").update(place).eq("id", look));
  }
  if (on.length > 0) {
    unwrap(
      await client.from("outfit_activities").upsert(
        on.map((activity_id) => ({
          outfit_id: look,
          activity_id,
          space_id: outfit.space_id,
        })),
        { ignoreDuplicates: true },
      ),
    );
  }
  if (off.length > 0) {
    unwrap(
      await client
        .from("outfit_activities")
        .delete()
        .eq("outfit_id", look)
        .in("activity_id", off),
    );
  }
  refresh();
}

/** A day and a place in it, and the words for that part of the day. */
function inDay(onDay: string, place: number) {
  const at = z.number().min(0).lt(2880).parse(place);
  return { day: day.parse(onDay), day_place: at, time_of_day: partOf(at) };
}

export async function deleteOutfit(spaceKey: string, outfitId: string) {
  unwrap(
    await db(spaceKey).from("outfits").delete().eq("id", id.parse(outfitId)),
  );
  refresh();
}

/** Closes or opens the lock on a look. A packed look is locked without it. */
export async function setLocked(
  spaceKey: string,
  outfitId: string,
  locked: boolean,
) {
  unwrap(
    await db(spaceKey)
      .from("outfits")
      .update({ locked: z.boolean().parse(locked) })
      .eq("id", id.parse(outfitId)),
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
