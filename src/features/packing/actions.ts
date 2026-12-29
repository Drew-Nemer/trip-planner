"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { SLOT_VALUES } from "@/features/outfits/garments";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import type { Bag } from "@/lib/database.types";
import { addDays } from "@/lib/dates";
import { db, unwrap, unwrapRow } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  deletedMeanwhile,
  id,
  ok,
  parseForm,
  text,
} from "@/lib/forms";
import {
  BAG_COLOR_VALUES,
  BAG_KIND_VALUES,
  BAG_KINDS,
  guessBagKind,
  MAX_POCKETS,
  parsePockets,
} from "./bags";
import { guessCategory, PACKING_CATEGORY_VALUES } from "./categories";
import { detailsFor, detailsOf, WHEN_VALUES } from "./details";
import { withWhom } from "./gift";
import { gotOnTrip, LEGS, type Leg, tickFor } from "./leg";
import { parseQuickAdd } from "./quick-add";
import { basicsFor } from "./starters";
import { nameKey } from "./words";

/**
 * Where an item is: the bag it points at, that bag's name for readers that
 * only show it, and the pocket.
 */
type Placement = {
  bag_id: string | null;
  bag: string | null;
  pocket: string | null;
};
const NO_BAG: Placement = { bag_id: null, bag: null, pocket: null };

/** Where something is being put: a saved bag, or a new one by name. */
export type Destination = {
  bagId: string | null;
  /** Names a bag to make. A name that is already a saved bag means that bag. */
  newBag?: string | null;
  pocket?: string | null;
};
const destination = z.object({
  bagId: blankable(id).optional(),
  newBag: blankable(text(40)).optional(),
  pocket: blankable(text(40)).optional(),
});
const itemIds = z.array(id).min(1).max(500);
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Turns a destination into a placement. Whatever bag it names is brought on
 * the trip, a new name becomes a saved bag, and a new pocket is added to the
 * bag's own list, so a bag is always a real thing and never just a word.
 */
async function placeIn(
  spaceKey: string,
  trip: { id: string; space_id: string },
  to: Destination,
): Promise<Placement> {
  const { bagId, newBag, pocket } = destination.parse(to);
  const client = db(spaceKey);
  let bag: Bag | null = null;
  if (newBag) {
    const saved = unwrap(await client.from("bags").select("*"));
    bag = saved.find((known) => sameName(known.name, newBag)) ?? null;
    if (!bag) {
      const kind = guessBagKind(newBag);
      bag = unwrapRow(
        await client
          .from("bags")
          .insert({
            space_id: trip.space_id,
            name: newBag,
            kind,
            pockets: BAG_KINDS[kind].pockets,
          })
          .select()
          .single(),
      );
    }
  } else if (bagId) {
    bag = unwrapRow(
      await client.from("bags").select("*").eq("id", bagId).single(),
    );
  }
  if (!bag) return NO_BAG;
  unwrap(
    await client
      .from("trip_bags")
      .upsert(
        { trip_id: trip.id, bag_id: bag.id, space_id: trip.space_id },
        { onConflict: "trip_id,bag_id", ignoreDuplicates: true },
      ),
  );
  if (!pocket) return { bag_id: bag.id, bag: bag.name, pocket: null };
  const known = bag.pockets.find((name) => sameName(name, pocket));
  if (!known && bag.pockets.length < MAX_POCKETS) {
    unwrap(
      await client
        .from("bags")
        .update({ pockets: [...bag.pockets, pocket] })
        .eq("id", bag.id),
    );
  }
  return { bag_id: bag.id, bag: bag.name, pocket: known ?? pocket };
}

/**
 * Files what was typed. Something already on that person's list is not
 * listed twice: a bigger number tops it up, and typing it into a bag moves
 * it there. A T-shirt bought on the trip is not the one that came along, so
 * what is got there is only compared with other things got there.
 */
async function add(
  spaceKey: string,
  tripId: string,
  who: string | null,
  input: string,
  where: Placement | null,
  onTrip = false,
) {
  const lines = parseQuickAdd(input.slice(0, 2000));
  if (lines.length === 0) return;
  // "Maple syrup for Dad", got on the trip, is a gift for Dad.
  const typed = onTrip
    ? withWhom(lines)
    : lines.map((line) => ({ ...line, for: null }));
  const trip = await getTrip(spaceKey, tripId);
  const owners =
    who === EACH_PERSON
      ? (await listPeople(spaceKey)).map((person) => person.id)
      : [who ? id.parse(who) : null];
  const client = db(spaceKey);
  const listed = unwrap(
    await client
      .from("packing_items")
      .select("id, name, quantity, person_id, details")
      .eq("trip_id", trip.id)
      .eq("home_only", onTrip),
  );
  // A mug for Mom and a mug for Dad are two things.
  const keyOf = (name: string, personId: string | null, whom?: string | null) =>
    `${personId ?? ""}|${nameKey(name)}|${whom ?? ""}`.toLowerCase();
  const have = new Map(
    listed.map((row) => [
      keyOf(row.name, row.person_id, detailsOf(row).for),
      { id: row.id, quantity: row.quantity },
    ]),
  );

  const fresh = [];
  const changes: { id: string; quantity?: number }[] = [];
  for (const person_id of owners) {
    for (const { for: whom, ...item } of typed) {
      const key = keyOf(item.name, person_id, whom);
      const match = have.get(key);
      if (!match) {
        fresh.push({
          ...item,
          ...where,
          ...(onTrip ? gotOnTrip() : {}),
          category: guessCategory(item.name),
          details: whom ? { for: whom } : {},
          person_id,
          trip_id: trip.id,
          space_id: trip.space_id,
        });
        // "Socks, socks" on one line is still one item.
        have.set(key, { id: "", quantity: item.quantity });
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

/** Starts a list with what most people bring, for each person their own. */
export async function addBasics(
  spaceKey: string,
  tripId: string,
  who: string | null,
) {
  const people = await listPeople(spaceKey);
  const alone = people.length < 2;
  if (who !== EACH_PERSON) {
    const person = people.find(({ id }) => id === who) ?? (alone && people[0]);
    await add(
      spaceKey,
      tripId,
      who,
      basicsFor((person || null)?.sex ?? null, alone),
      null,
    );
    return;
  }
  for (const { id, sex } of people) {
    await add(spaceKey, tripId, id, basicsFor(sex, alone), null);
  }
}

/** The add row at the end of a bag: what is typed goes straight into it. */
export async function addToBag(
  spaceKey: string,
  tripId: string,
  who: string | null,
  bagId: string,
  input: string,
) {
  const trip = await getTrip(spaceKey, tripId);
  await add(
    spaceKey,
    tripId,
    who,
    input,
    await placeIn(spaceKey, trip, { bagId }),
  );
}

/**
 * Adds something got on the trip, such as a souvenir. It goes only on the list
 * for going home, and into a bag when one is open.
 */
export async function addFromTrip(
  spaceKey: string,
  tripId: string,
  who: string | null,
  bagId: string | null,
  input: string,
) {
  const trip = await getTrip(spaceKey, tripId);
  const where = bagId ? await placeIn(spaceKey, trip, { bagId }) : null;
  await add(spaceKey, tripId, who, input, where, true);
}

/** What the bag and pocket pickers send for "a new one, named beside". */
const NEW = "__new__";

const item = z.object({
  name: text(120),
  quantity: z.coerce.number().int().min(1).max(99),
  category: z.enum(PACKING_CATEGORY_VALUES),
  person_id: blankable(id),
  bag_id: blankable(z.union([id, z.literal(NEW)])),
  bag_name: blankable(text(40)).optional(),
  // The pocket is only asked once a bag is chosen.
  pocket: blankable(text(40)).optional(),
  pocket_name: blankable(text(40)).optional(),
  // The rest are only asked of the kinds of thing they fit.
  size: blankable(text(20)).optional(),
  slot: blankable(z.enum(SLOT_VALUES)).optional(),
  when: blankable(z.enum(WHEN_VALUES)).optional(),
  keep_close: z.literal("on").optional(),
  charge: z.literal("on").optional(),
  last: z.literal("on").optional(),
  gift_for: blankable(text(40)).optional(),
});

export async function updatePackingItem(
  spaceKey: string,
  itemId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(item, formData);
  if ("failure" in parsed) return parsed.failure;
  const { changed } = parsed;
  const { bag_id, bag_name, pocket, pocket_name } = parsed.data;
  const { when, keep_close, charge, last, gift_for } = parsed.data;
  if (bag_id === NEW && !bag_name) {
    return { ok: false, error: "Give the new bag a name." };
  }
  const client = db(spaceKey);
  const [before] = unwrap(
    await client
      .from("packing_items")
      .select("trip_id, space_id, category, details")
      .eq("id", id.parse(itemId)),
  );
  if (!before) return deletedMeanwhile("item");
  const moved = (["bag_id", "bag_name", "pocket", "pocket_name"] as const).some(
    changed,
  );
  const where = moved
    ? await placeIn(
        spaceKey,
        { id: before.trip_id, space_id: before.space_id },
        {
          bagId: bag_id === NEW ? null : bag_id,
          newBag: bag_id === NEW ? bag_name : null,
          pocket: pocket === NEW ? pocket_name : pocket,
        },
      )
    : null;
  const plain = (
    ["name", "quantity", "category", "person_id", "size", "slot"] as const
  ).filter(changed);
  unwrap(
    await client
      .from("packing_items")
      .update({
        ...Object.fromEntries(plain.map((name) => [name, parsed.data[name]])),
        ...where,
        // What this kind of thing is asked, as answered; the rest is dropped.
        details: detailsFor(
          changed("category") ? parsed.data.category : before.category,
          {
            ...detailsOf(before),
            ...(changed("when") && { when: when ?? undefined }),
            ...(changed("keep_close") && { keep_close: keep_close && true }),
            ...(changed("charge") && { charge: charge && true }),
            ...(changed("last") && { last: last && true }),
            ...(changed("gift_for") && { for: gift_for ?? undefined }),
          },
        ),
      })
      .eq("id", id.parse(itemId)),
  );
  refresh();
  return ok;
}

const leg = z.enum(LEGS);

/** Ticks, or unticks, one thing for the way out. */
export async function setPacked(
  spaceKey: string,
  itemId: string,
  packed: boolean,
) {
  await setPackedMany(spaceKey, [itemId], packed);
}

/**
 * Starts packing to go home, or goes back to the way out. It only says which
 * set of ticks the household is on: neither set is cleared either way.
 */
export async function packFor(spaceKey: string, tripId: string, to: Leg) {
  unwrap(
    await db(spaceKey)
      .from("trips")
      .update({
        repacking_since:
          leg.parse(to) === "home" ? new Date().toISOString() : null,
      })
      .eq("id", id.parse(tripId)),
  );
  refresh();
}

/**
 * Puts several things in a bag, and a pocket of it, in one go. No bag takes
 * them out of whatever they were in.
 */
export async function moveItems(
  spaceKey: string,
  tripId: string,
  ids: string[],
  to: Destination,
  alsoPacked: boolean,
  on: Leg = "out",
) {
  const trip = await getTrip(spaceKey, tripId);
  const where = await placeIn(spaceKey, trip, to);
  unwrap(
    await db(spaceKey)
      .from("packing_items")
      .update({ ...where, ...(alsoPacked ? tickFor(leg.parse(on), true) : {}) })
      .in("id", itemIds.parse(ids)),
  );
  refresh();
}

/** Ticks, or unticks, several things at once. */
export async function setPackedMany(
  spaceKey: string,
  ids: string[],
  packed: boolean,
  on: Leg = "out",
) {
  unwrap(
    await db(spaceKey)
      .from("packing_items")
      .update(tickFor(leg.parse(on), packed))
      .in("id", itemIds.parse(ids)),
  );
  refresh();
}

const snapshot = z
  .array(
    z.object({
      id,
      bag_id: id.nullable(),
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
    bag_id: string | null;
    bag: string | null;
    pocket: string | null;
    packed: boolean;
  }[],
  on: Leg = "out",
) {
  const client = db(spaceKey);
  const ticked = leg.parse(on);
  // Things that shared a place go back in one write.
  const places = new Map<string, z.infer<typeof snapshot>>();
  for (const row of snapshot.parse(before)) {
    const key = JSON.stringify([row.bag_id, row.pocket, row.packed]);
    places.set(key, [...(places.get(key) ?? []), row]);
  }
  await Promise.all(
    [...places.values()].map(async (rows) =>
      unwrap(
        await client
          .from("packing_items")
          .update({
            bag_id: rows[0].bag_id,
            bag: rows[0].bag,
            pocket: rows[0].pocket,
            ...tickFor(ticked, rows[0].packed),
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

export async function deletePackingItem(spaceKey: string, itemId: string) {
  unwrap(
    await db(spaceKey)
      .from("packing_items")
      .delete()
      .eq("id", id.parse(itemId)),
  );
  refresh();
}

const bagForm = z.object({
  name: text(40),
  kind: z.enum(BAG_KIND_VALUES),
  color: blankable(z.enum(BAG_COLOR_VALUES)),
  person_id: blankable(id),
  // "Lid, front pocket": one line, split into names.
  pockets: z.string().max(600).default(""),
});

async function insertBag(
  spaceKey: string,
  spaceId: string,
  bag: z.infer<typeof bagForm>,
) {
  return unwrapRow(
    await db(spaceKey)
      .from("bags")
      .insert({
        ...bag,
        pockets: parsePockets(bag.pockets),
        space_id: spaceId,
      })
      .select("id")
      .single(),
  );
}

/** Saves a new bag to the household, ready for any trip. */
export async function saveBag(
  spaceKey: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(bagForm, formData);
  if ("failure" in parsed) return parsed.failure;
  const space = await getSpace(spaceKey);
  await insertBag(spaceKey, space.id, parsed.data);
  refresh();
  return ok;
}

/** Saves a new bag to the household and brings it on this trip. */
export async function createBag(
  spaceKey: string,
  tripId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(bagForm, formData);
  if ("failure" in parsed) return parsed.failure;
  const trip = await getTrip(spaceKey, tripId);
  const bag = await insertBag(spaceKey, trip.space_id, parsed.data);
  unwrap(
    await db(spaceKey)
      .from("trip_bags")
      .insert({ trip_id: trip.id, bag_id: bag.id, space_id: trip.space_id }),
  );
  refresh();
  return ok;
}

/**
 * Changes a bag itself, on every trip it is on. Things in it follow a new
 * name, and things in a pocket that is taken away sit loose in the bag.
 */
export async function updateBag(
  spaceKey: string,
  bagId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(bagForm, formData);
  if ("failure" in parsed) return parsed.failure;
  if (!parsed.changes) return ok;
  const { pockets: _, ...changes } = parsed.changes;
  const pockets = parsePockets(parsed.data.pockets);
  const client = db(spaceKey);
  const kept = unwrap(
    await client
      .from("bags")
      .update(parsed.changed("pockets") ? { ...changes, pockets } : changes)
      .eq("id", id.parse(bagId))
      .select("id"),
  );
  if (kept.length === 0) return deletedMeanwhile("bag");
  const inside = parsed.changed("pockets")
    ? unwrap(
        await client
          .from("packing_items")
          .select("id, pocket")
          .eq("bag_id", bagId),
      )
    : [];
  const loose = inside
    .filter((row) => row.pocket && !pockets.includes(row.pocket))
    .map((row) => row.id);
  if (parsed.changed("name")) {
    unwrap(
      await client
        .from("packing_items")
        .update({ bag: parsed.data.name })
        .eq("bag_id", bagId),
    );
  }
  if (loose.length > 0) {
    unwrap(
      await client
        .from("packing_items")
        .update({ pocket: null })
        .in("id", loose),
    );
  }
  refresh();
  return ok;
}

/** Brings a saved bag on this trip. */
export async function bringBag(
  spaceKey: string,
  tripId: string,
  bagId: string,
) {
  const trip = await getTrip(spaceKey, tripId);
  await placeIn(spaceKey, trip, { bagId: id.parse(bagId) });
  refresh();
}

/**
 * Leaves a bag at home for this trip. The bag stays saved, and what was in
 * it for this trip goes back to "not in a bag yet".
 */
export async function leaveBagBehind(
  spaceKey: string,
  tripId: string,
  bagId: string,
) {
  const client = db(spaceKey);
  unwrap(
    await client
      .from("packing_items")
      .update(NO_BAG)
      .eq("trip_id", id.parse(tripId))
      .eq("bag_id", id.parse(bagId)),
  );
  unwrap(
    await client
      .from("trip_bags")
      .delete()
      .eq("trip_id", tripId)
      .eq("bag_id", bagId),
  );
  refresh();
}

/**
 * Deletes a bag for good. On trips still to come its things go back to "not
 * in a bag"; trips that are over keep the bag's name as words, so an old
 * list still reads the way it was packed.
 */
export async function deleteBag(spaceKey: string, bagId: string) {
  const client = db(spaceKey);
  id.parse(bagId);
  // The server keeps world time: a day's grace, so a trip ending tonight at
  // home is not taken for one that is over.
  const yesterday = addDays(new Date().toISOString().slice(0, 10), -1);
  const current = unwrap(
    await client.from("trips").select("id").gte("end_date", yesterday),
  );
  if (current.length > 0) {
    unwrap(
      await client
        .from("packing_items")
        .update(NO_BAG)
        .eq("bag_id", bagId)
        .in(
          "trip_id",
          current.map((trip) => trip.id),
        ),
    );
  }
  // The link on the remaining items empties itself when the bag goes.
  unwrap(await client.from("bags").delete().eq("id", bagId));
  refresh();
}
