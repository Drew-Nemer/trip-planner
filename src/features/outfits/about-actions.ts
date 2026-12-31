"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type {
  OutfitActivity,
  OutfitItem,
  OutfitRow,
} from "@/lib/database.types";
import { addOnce, db, unwrap, unwrapRow } from "@/lib/db";
import { id } from "@/lib/forms";
import type { PutBack } from "@/lib/stays";
import { takenOut } from "./both-notes";
import { type Choices, joinChoices, MAX_CHOICES } from "./choices";
import { inDay } from "./in-day";
import { changeChoices } from "./save-choices";
import { saveNote } from "./save-note";

// What the panel about a look does. Its clothes are changed on the stage.

/** A look with everything that hangs on it, enough to put it back. */
type WholeLook = {
  outfit: OutfitRow;
  items: OutfitItem[];
  plans: OutfitActivity[];
};

type Client = ReturnType<typeof db>;

async function readWhole(client: Client, outfitId: string): Promise<WholeLook> {
  const [outfit, items, plans] = await Promise.all([
    client
      .from("outfits")
      .select("*")
      .eq("id", outfitId)
      .single()
      .then(unwrapRow),
    client
      .from("outfit_items")
      .select("*")
      .eq("outfit_id", outfitId)
      .then(unwrap),
    client
      .from("outfit_activities")
      .select("*")
      .eq("outfit_id", outfitId)
      .then(unwrap),
  ]);
  return { outfit, items, plans };
}

/** What is there already stays as it is. */
const ONCE = { ignoreDuplicates: true };

/**
 * The database checks every value, and only takes this household's own. When
 * the signal went before the answer came, some of it or all is back already,
 * and a second Undo puts back the rest.
 */
async function insertWhole(client: Client, look: WholeLook) {
  unwrap(await client.from("outfits").upsert(look.outfit, ONCE));
  await Promise.all([
    look.items.length > 0 &&
      client.from("outfit_items").upsert(look.items, ONCE).then(unwrap),
    look.plans.length > 0 &&
      client.from("outfit_activities").upsert(look.plans, ONCE).then(unwrap),
  ]);
}

/** Whose look it is. Null when it is nobody's in particular. */
export async function giveLook(
  spaceKey: string,
  outfitId: string,
  personId: string | null,
) {
  unwrapRow(
    await db(spaceKey)
      .from("outfits")
      .update({ person_id: id.nullable().parse(personId) })
      .eq("id", id.parse(outfitId))
      .select("id")
      .single(),
  );
  refresh();
}

/** A blank name is taken away, and the look is called by its plan again. */
export async function nameLook(
  spaceKey: string,
  outfitId: string,
  input: string,
): Promise<string> {
  const name = z.string().max(80).parse(input).trim();
  unwrapRow(
    await db(spaceKey)
      .from("outfits")
      .update({ name: name || null })
      .eq("id", id.parse(outfitId))
      .select("id")
      .single(),
  );
  refresh();
  return name;
}

/** Gives back the note as it is now: with the other person's words, if any. */
export async function noteLook(
  spaceKey: string,
  outfitId: string,
  input: string,
  was: string,
): Promise<string> {
  const [note, before] = [input, was].map((text) =>
    z.string().max(4000).parse(text),
  );
  const saved = await saveNote(
    db(spaceKey),
    id.parse(outfitId),
    note.slice(0, 2000),
    before,
  );
  refresh();
  return saved;
}

/** "Dinner look 2" for a copy of "Dinner look". One without a name has none. */
const nameOfCopy = (name: string | null) => {
  const [, plain, number] = name?.match(/^(.*?)(?: (\d+))?$/) ?? [];
  return plain ? `${plain.slice(0, 76)} ${Number(number ?? 1) + 1}` : null;
};

/**
 * The same look once more, to be made different. It is for no plan yet: two of
 * one person on a plan would hide each other there. `spot` is where in the
 * trip it waits, beside the one it came from.
 */
export async function copyLook(
  spaceKey: string,
  outfitId: string,
  spot: { day: string; place: number } | null,
  /** The id it gets, made on the phone: see `sendOnce`. */
  as?: string,
): Promise<string> {
  const client = db(spaceKey);
  const look = await readWhole(client, id.parse(outfitId));
  const { created_at: _, ...outfit } = look.outfit;
  const looks = () => client.from("outfits");
  const copy = await addOnce(
    id.optional().parse(as),
    (id) =>
      looks().insert({
        ...outfit,
        id,
        name: nameOfCopy(outfit.name),
        locked: false,
        ...(spot && inDay(spot.day, spot.place)),
      }),
    (id) => looks().select("id").eq("id", id).maybeSingle(),
  );
  if (look.items.length > 0) {
    const items = look.items.map((item) => ({ ...item, outfit_id: copy.id }));
    unwrap(await client.from("outfit_items").upsert(items, ONCE));
  }
  return copy.id;
}

/**
 * Deletes a look and gives it back, for Undo. Its pieces stay on the packing
 * list. The page is not drawn again here: the look may be the one on it, and
 * whoever deletes it goes to another page.
 */
export async function takeLook(
  spaceKey: string,
  outfitId: string,
): Promise<WholeLook> {
  const client = db(spaceKey);
  const look = await readWhole(client, id.parse(outfitId));
  unwrap(await client.from("outfits").delete().eq("id", look.outfit.id));
  return look;
}

/** Undo of copying. Fine as well when it is gone already. */
export async function dropCopy(spaceKey: string, outfitId: string) {
  unwrap(
    await db(spaceKey).from("outfits").delete().eq("id", id.parse(outfitId)),
  );
}

/** Undo of deleting: the same look, with its pieces and its plans. */
export async function bringBackLook(spaceKey: string, look: WholeLook) {
  await insertWhole(db(spaceKey), look);
}

/** Everything that joining two looks changed. */
type Joined = {
  into: {
    id: string;
    choices: Choices;
    notes: string | null;
    /** The note once both were in it. */
    joined?: string | null;
  };
  /** The plans it was not worn for before. */
  plans: string[];
  gone: WholeLook;
};

/**
 * "Make it choice B": this look becomes the next choice of another one, which
 * is then worn for the plans of both. Gives back what takes it apart again.
 */
export async function joinLook(
  spaceKey: string,
  outfitId: string,
  intoId: string,
): Promise<Joined> {
  const client = db(spaceKey);
  const [gone, into] = await Promise.all([
    readWhole(client, id.parse(outfitId)),
    readWhole(client, id.parse(intoId)),
  ]);
  const other = {
    count: gone.outfit.choice_count,
    chosen: null,
    pieces: gone.items,
  };
  const before = await changeChoices(client, into.outfit.id, (look) => {
    // Someone may have added a choice since. The other look is not lost then.
    if (look.count + other.count > MAX_CHOICES) throw new Error("No room left");
    return joinChoices(look, other);
  });
  const worn = new Set(into.plans.map((plan) => plan.activity_id));
  const plans = gone.plans.filter((plan) => !worn.has(plan.activity_id));
  if (plans.length > 0) {
    unwrap(
      await client
        .from("outfit_activities")
        .insert(plans.map((plan) => ({ ...plan, outfit_id: into.outfit.id }))),
    );
  }
  let joined = into.outfit.notes;
  if (gone.outfit.notes) {
    const notes = [into.outfit.notes, gone.outfit.notes]
      .filter(Boolean)
      .join("\n")
      .slice(0, 2000);
    joined = notes;
    unwrap(
      await client.from("outfits").update({ notes }).eq("id", into.outfit.id),
    );
  }
  unwrap(await client.from("outfits").delete().eq("id", gone.outfit.id));
  return {
    into: {
      id: into.outfit.id,
      choices: before,
      notes: into.outfit.notes,
      joined,
    },
    plans: plans.map((plan) => plan.activity_id),
    gone,
  };
}

/** Undo of joining: two looks again. */
export async function takeApart(
  spaceKey: string,
  { into, plans, gone }: Joined,
): Promise<PutBack> {
  const client = db(spaceKey);
  await changeChoices(client, id.parse(into.id), () => into.choices);
  const { notes } = unwrapRow(
    await client.from("outfits").select("notes").eq("id", into.id).single(),
  );
  // An app from before doesn't say what the note was: then it is put back.
  const { joined = notes } = into;
  // What someone wrote in it since stays. Null: it can't be told apart.
  const back = takenOut(into.notes ?? "", joined ?? "", notes ?? "");
  if (back !== null) {
    unwrap(
      await client
        .from("outfits")
        .update({ notes: back || null })
        .eq("id", into.id),
    );
  }
  if (plans.length > 0) {
    unwrap(
      await client
        .from("outfit_activities")
        .delete()
        .eq("outfit_id", into.id)
        .in("activity_id", plans),
    );
  }
  await insertWhole(client, gone);
  return {
    stays:
      back === null
        ? "Two outfits again. The note has changed since, so it stays as it is now"
        : null,
  };
}
