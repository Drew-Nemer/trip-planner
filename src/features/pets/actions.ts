"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getSpace } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import type {
  Pet,
  PetCare,
  PetItem,
  PetKind,
  PetList,
  TripPet,
  TripPetCheck,
} from "@/lib/database.types";
import { addOnce, db, unwrap, unwrapRow } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  id,
  ok,
  parseForm,
  text,
} from "@/lib/forms";
import { notYetListed, PET_CARE_VALUES, parseThings } from "./care";
import { PET_KIND_VALUES, PET_KINDS } from "./kinds";

const list = z.enum(["sitter", "travel"]);
const care = z.enum(PET_CARE_VALUES);

const pet = z.object({
  name: text(40),
  kind: z.enum(PET_KIND_VALUES),
  feeding: blankable(text(1000)),
  medication: blankable(text(1000)),
  vet: blankable(text(1000)),
  notes: blankable(text(1000)),
});
const newPet = pet.extend({
  // A ticked box on the form for a new pet.
  starter: z.literal("on").optional(),
  // Asked only of someone new, as "What usually comes along?".
  usual_care: care.optional(),
});

/** Adds a pet, with the usual things for its kind on both lists unless unticked. */
export async function addPet(
  spaceKey: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(newPet, formData);
  if ("failure" in parsed) return parsed.failure;
  const { starter, ...fields } = parsed.data;
  await insertPet(spaceKey, fields, starter === "on", parsed.as);
  refresh();
  return ok;
}

/**
 * A new pet of the kind that was tapped, with the usual things for it on both
 * lists. It is called what it is until someone types its name. The screen
 * makes up the id, so that it knows the pet when it appears.
 */
export async function makePet(spaceKey: string, petId: string, kind: PetKind) {
  const of = pet.shape.kind.parse(kind);
  const name = PET_KINDS[of].label;
  await insertPet(spaceKey, { name, kind: of }, true, id.parse(petId));
  refresh();
}

async function insertPet(
  spaceKey: string,
  fields: Partial<Pet> & Pick<Pet, "name" | "kind">,
  withUsual: boolean,
  as?: string,
) {
  const space = await getSpace(spaceKey);
  const client = db(spaceKey);
  const { name, kind } = fields;
  const added = await addOnce(
    as,
    (id) => client.from("pets").insert({ ...fields, id, space_id: space.id }),
    (id) =>
      client.from("pets").select("id").match({ id, name, kind }).maybeSingle(),
  );
  if (!withUsual) return;
  // Sent again, its things are there too, unless the first time broke off.
  if (added.isAgain) {
    const listed = await client
      .from("pet_items")
      .select("id")
      .eq("pet_id", added.id)
      .limit(1);
    if (unwrap(listed).length > 0) return;
  }
  const usual = PET_KINDS[fields.kind].starter;
  const rows = (["sitter", "travel"] as const).flatMap((which) =>
    usual[which].map((name) => ({
      name,
      list: which,
      pet_id: added.id,
      space_id: space.id,
    })),
  );
  if (rows.length > 0) unwrap(await client.from("pet_items").insert(rows));
}

const petChanges = pet.partial();
export type PetChanges = Partial<
  Pick<Pet, "name" | "kind" | "feeding" | "medication" | "vet" | "notes">
>;

/**
 * Changes a pet, on every trip. It only writes what is given, so two people
 * can change one pet at once.
 */
export async function changePet(
  spaceKey: string,
  petId: string,
  changes: PetChanges,
) {
  // It throws when somebody has deleted the pet meanwhile.
  unwrapRow(
    await db(spaceKey)
      .from("pets")
      .update(petChanges.parse(changes))
      .eq("id", id.parse(petId))
      .select("id")
      .single(),
  );
  refresh();
}

export type DeletedPet = {
  pet: Pet;
  things: PetItem[];
  /** What was to happen to it on each trip, and what was ready for it. */
  on: TripPet[];
  ready: TripPetCheck[];
};

/**
 * Deletes a pet, with its lists and every trip's ticks. Gives back what Undo
 * needs, or null when it was already gone.
 */
export async function deletePet(
  spaceKey: string,
  petId: string,
): Promise<DeletedPet | null> {
  const client = db(spaceKey);
  id.parse(petId);
  const [things, on] = await Promise.all([
    client.from("pet_items").select("*").eq("pet_id", petId).then(unwrap),
    client.from("trip_pets").select("*").eq("pet_id", petId).then(unwrap),
  ]);
  const ready = unwrap(
    await client
      .from("trip_pet_checks")
      .select("*")
      .in(
        "pet_item_id",
        things.map((thing) => thing.id),
      ),
  );
  const [gone] = unwrap(
    await client.from("pets").delete().eq("id", petId).select("*"),
  );
  refresh();
  return gone ? { pet: gone, things, on, ready } : null;
}

/** Undo: the pet is back, with its lists and what was said for each trip. */
export async function bringPetBack(
  spaceKey: string,
  { pet, things, on, ready }: DeletedPet,
) {
  const client = db(spaceKey);
  // The database checks every value, and only takes this household's own.
  unwrap(await client.from("pets").insert(pet));
  if (things.length > 0) unwrap(await client.from("pet_items").insert(things));
  if (on.length > 0) unwrap(await client.from("trip_pets").insert(on));
  if (ready.length > 0) {
    unwrap(await client.from("trip_pet_checks").insert(ready));
  }
  refresh();
}

/** Puts names on one of a pet's lists, leaving out what is already there. */
async function listThings(
  spaceKey: string,
  petId: string,
  which: PetList,
  names: string[],
) {
  if (names.length === 0) return;
  const space = await getSpace(spaceKey);
  const client = db(spaceKey);
  const pet_id = id.parse(petId);
  const listed = unwrap(
    await client
      .from("pet_items")
      .select("name")
      .eq("pet_id", pet_id)
      .eq("list", which),
  );
  const fresh = notYetListed(
    names,
    listed.map((row) => row.name),
  );
  if (fresh.length > 0) {
    unwrap(
      await client.from("pet_items").insert(
        fresh.map((name) => ({
          name,
          list: which,
          pet_id,
          space_id: space.id,
        })),
      ),
    );
  }
  refresh();
}

/**
 * Adds whatever was typed to a pet's list: "hay, pellets, 6 cans of food" is
 * three things. The list belongs to the pet, so it is there on the next trip.
 */
export async function addPetThings(
  spaceKey: string,
  petId: string,
  which: PetList,
  input: string,
) {
  await listThings(
    spaceKey,
    petId,
    list.parse(which),
    parseThings(input.slice(0, 2000)),
  );
}

/** Starts a list with the usual things for that kind of animal. */
export async function addUsualThings(
  spaceKey: string,
  petId: string,
  which: PetList,
) {
  const kind = unwrapRow(
    await db(spaceKey)
      .from("pets")
      .select("kind")
      .eq("id", id.parse(petId))
      .single(),
  ).kind;
  await listThings(
    spaceKey,
    petId,
    list.parse(which),
    PET_KINDS[kind].starter[list.parse(which)],
  );
}

export async function renamePetThing(
  spaceKey: string,
  itemId: string,
  name: string,
) {
  unwrapRow(
    await db(spaceKey)
      .from("pet_items")
      .update({ name: text(120).parse(name) })
      .eq("id", id.parse(itemId))
      .select("id")
      .single(),
  );
  refresh();
}

const removedThing = z.object({
  id,
  pet_id: id,
  name: text(120),
  list,
  created_at: z.string(),
  /** The trips it was ready for. */
  readyFor: z.array(id),
});
export type RemovedPetThing = z.infer<typeof removedThing>;

/**
 * Takes a thing off the pet's list, on every trip. Gives back what Undo
 * needs, or null when it was already gone.
 */
export async function removePetThing(
  spaceKey: string,
  itemId: string,
): Promise<RemovedPetThing | null> {
  const client = db(spaceKey);
  const ready = unwrap(
    await client
      .from("trip_pet_checks")
      .select("trip_id")
      .eq("pet_item_id", id.parse(itemId)),
  );
  const [removed] = unwrap(
    await client
      .from("pet_items")
      .delete()
      .eq("id", itemId)
      .select("id, pet_id, name, list, created_at"),
  );
  refresh();
  return removed
    ? { ...removed, readyFor: ready.map(({ trip_id }) => trip_id) }
    : null;
}

/** Undo: the thing is back in its place, ready for the same trips. */
export async function putBackPetThing(
  spaceKey: string,
  removed: RemovedPetThing,
) {
  const { readyFor, ...thing } = removedThing.parse(removed);
  const { id: space_id } = await getSpace(spaceKey);
  const client = db(spaceKey);
  unwrap(await client.from("pet_items").insert({ ...thing, space_id }));
  if (readyFor.length > 0) {
    unwrap(
      await client.from("trip_pet_checks").insert(
        readyFor.map((trip_id) => ({
          trip_id,
          pet_item_id: thing.id,
          space_id,
        })),
      ),
    );
  }
  refresh();
}

/** Ticks, or unticks, a thing as ready for one trip. */
export async function setPetThingReady(
  spaceKey: string,
  tripId: string,
  itemId: string,
  ready: boolean,
) {
  const trip = await getTrip(spaceKey, tripId);
  const client = db(spaceKey);
  const pet_item_id = id.parse(itemId);
  unwrap(
    ready
      ? await client.from("trip_pet_checks").upsert(
          { trip_id: trip.id, pet_item_id, space_id: trip.space_id },
          // Ticked twice, from two phones, is still ticked.
          { onConflict: "trip_id,pet_item_id", ignoreDuplicates: true },
        )
      : await client
          .from("trip_pet_checks")
          .delete()
          .eq("trip_id", trip.id)
          .eq("pet_item_id", pet_item_id),
  );
  refresh();
}

/** Says what happens to a pet on one trip. */
export async function setPetCare(
  spaceKey: string,
  tripId: string,
  petId: string,
  next: PetCare,
) {
  const trip = await getTrip(spaceKey, tripId);
  unwrap(
    await db(spaceKey)
      .from("trip_pets")
      .upsert(
        {
          trip_id: trip.id,
          pet_id: id.parse(petId),
          space_id: trip.space_id,
          care: care.parse(next),
        },
        { onConflict: "trip_id,pet_id" },
      ),
  );
  refresh();
}

const houseNotes = blankable(text(2000));

/** What a sitter needs to know that is not about one pet. */
export async function setSitterNotes(spaceKey: string, words: string) {
  const space = await getSpace(spaceKey);
  unwrap(
    await db(spaceKey)
      .from("spaces")
      .update({ sitter_notes: houseNotes.parse(words) })
      .eq("id", space.id),
  );
  refresh();
}

const onOff = z.boolean();

/**
 * Switches pets on or off for the household. Off hides them on every trip
 * and keeps every pet, list and note.
 */
export async function setPetsOn(spaceKey: string, on: boolean) {
  const space = await getSpace(spaceKey);
  unwrap(
    await db(spaceKey)
      .from("spaces")
      .update({ pets_on: onOff.parse(on) })
      .eq("id", space.id),
  );
  refresh();
}

/** Brings pets back on a trip they were left out of, and in the household. */
export async function bringPetsBack(spaceKey: string, tripId: string) {
  const [trip, space] = await Promise.all([
    getTrip(spaceKey, tripId),
    getSpace(spaceKey),
  ]);
  if (!space.pets_on) await setPetsOn(spaceKey, true);
  unwrap(
    await db(spaceKey)
      .from("trips")
      .update({ pets_on: true })
      .eq("id", trip.id),
  );
  refresh();
}
