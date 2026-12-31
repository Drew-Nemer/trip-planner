"use server";

import { z } from "zod";
import { SLOT_VALUES } from "@/features/outfits/garments";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { getMe } from "@/features/spaces/me";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import type {
  Bag,
  Database,
  OutfitItem,
  PackingItem,
  TripBag,
} from "@/lib/database.types";
import { addDays } from "@/lib/dates";
import { addOnce, db, unwrap, unwrapRow } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  deletedMeanwhile,
  id,
  ok,
  parseForm,
  text,
} from "@/lib/forms";
import { refresh } from "@/lib/refresh";
import {
  BAG_COLOR_VALUES,
  BAG_KIND_VALUES,
  BAG_KINDS,
  type BagKind,
  goesInBag,
  guessBagKind,
  MAX_POCKETS,
  newBag,
  parsePockets,
} from "./bags";
import { guessCategory, PACKING_CATEGORY_VALUES } from "./categories";
import { detailsFor, detailsOf, WHEN_VALUES, withFacts } from "./details";
import { withWhom } from "./gift";
import type { LeftIn } from "./left-home";
import { gotOnTrip, LEGS, type Leg, notComing, tickFor } from "./leg";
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

/** Several minutes of dictating. What is longer than this is cut off. */
const LONGEST_LINE = 10_000;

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
): Promise<string[]> {
  const lines = parseQuickAdd(input.slice(0, LONGEST_LINE));
  if (lines.length === 0) return [];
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
      .select("id, name, quantity, person_id, details, packed, home, bag_id")
      .eq("trip_id", trip.id)
      .eq("home_only", onTrip),
  );
  const gone = new Set(
    notComing(listed, onTrip ? "home" : "out").map((row) => row.id),
  );
  // A mug for Mom and a mug for Dad are two things.
  const keyOf = (name: string, personId: string | null, whom?: string | null) =>
    `${personId ?? ""}|${nameKey(name)}|${whom ?? ""}`.toLowerCase();
  const have = new Map(
    listed.map((row) => [
      keyOf(row.name, row.person_id, detailsOf(row).for),
      {
        id: row.id,
        quantity: row.quantity,
        gone: gone.has(row.id),
        bag_id: row.bag_id,
      },
    ]),
  );

  const fresh = [];
  const changes: {
    id: string;
    quantity?: number;
    gone: boolean;
    moves: boolean;
  }[] = [];
  for (const person_id of owners) {
    for (const { for: whom, ...item } of typed) {
      const key = keyOf(item.name, person_id, whom);
      const match = have.get(key);
      // One that is in that bag already keeps its pocket.
      const moves = where !== null && match?.bag_id !== where.bag_id;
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
        have.set(key, {
          id: "",
          quantity: item.quantity,
          gone: false,
          bag_id: null,
        });
      } else if (
        match.id &&
        (moves || match.gone || item.quantity > match.quantity)
      ) {
        changes.push({
          id: match.id,
          // Adding what was not coming says that it is.
          gone: match.gone,
          moves,
          quantity: item.quantity > match.quantity ? item.quantity : undefined,
        });
      }
    }
  }
  const added =
    fresh.length > 0
      ? unwrap(await client.from("packing_items").insert(fresh).select("id"))
      : [];
  await Promise.all(
    changes.map(async (change) =>
      unwrap(
        await client
          .from("packing_items")
          .update({
            ...(change.moves ? where : {}),
            ...(change.quantity ? { quantity: change.quantity } : {}),
            ...(change.gone ? { home: null } : {}),
          })
          .eq("id", change.id),
      ),
    ),
  );
  refresh();
  return added.map((row) => row.id);
}

const places = z
  .array(
    z.object({
      bagId: id.nullable(),
      things: z.string().max(LONGEST_LINE),
      shared: z.boolean().optional(),
    }),
  )
  .max(50);

/**
 * Adds what was typed or tapped, each part to the bag it goes in, and gives
 * back the ids of what is new so it can be undone. `who` is a person, nobody
 * (shared), or `EACH_PERSON` to give everyone their own: one line of "wallet,
 * ID" becomes a wallet and an ID each. A part can be shared whoever it is for.
 *
 * On the way home it was got on the trip, such as a souvenir, and goes only
 * on the list for going home.
 */
export async function addThings(
  spaceKey: string,
  tripId: string,
  who: string | null,
  to: { bagId: string | null; things: string; shared?: boolean }[],
  on: Leg = "out",
): Promise<string[]> {
  const trip = await getTrip(spaceKey, tripId);
  const onTrip = leg.parse(on) === "home";
  const added: string[] = [];
  // One after another, so a thing named twice is not listed twice.
  for (const { bagId, things, shared } of places.parse(to)) {
    const where = bagId ? await placeIn(spaceKey, trip, { bagId }) : null;
    const whose = shared ? null : who;
    added.push(...(await add(spaceKey, tripId, whose, things, where, onTrip)));
  }
  return added;
}

/** Undo of adding: takes things off the list again. */
export async function removeItems(spaceKey: string, ids: string[]) {
  unwrap(
    await db(spaceKey)
      .from("packing_items")
      .delete()
      .in("id", itemIds.parse(ids)),
  );
  refresh();
}

const amounts = z
  .array(z.object({ id, quantity: z.number().int().min(1).max(99) }))
  .max(500);

/** Undo of adding more of a thing: how many there were before. */
export async function setAmounts(
  spaceKey: string,
  before: { id: string; quantity: number }[],
) {
  const client = db(spaceKey);
  await Promise.all(
    amounts
      .parse(before)
      .map(async ({ id, quantity }) =>
        unwrap(
          await client.from("packing_items").update({ quantity }).eq("id", id),
        ),
      ),
  );
  refresh();
}

/** Starts a list with what most people bring, for each person their own. */
export async function addBasics(
  spaceKey: string,
  tripId: string,
  who: string | null,
): Promise<string[]> {
  const people = await listPeople(spaceKey);
  const alone = people.length < 2;
  if (who !== EACH_PERSON) {
    const person = people.find(({ id }) => id === who) ?? (alone && people[0]);
    const basics = basicsFor((person || null)?.sex ?? null, alone);
    return add(spaceKey, tripId, who, basics, null);
  }
  const added: string[] = [];
  for (const { id, sex } of people) {
    const basics = basicsFor(sex, alone);
    added.push(...(await add(spaceKey, tripId, id, basics, null)));
  }
  return added;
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

const change = z
  .strictObject({
    quantity: item.shape.quantity,
    category: item.shape.category,
    person_id: id.nullable(),
    when: z.enum(WHEN_VALUES).nullable(),
    keep_close: z.boolean(),
    charge: z.boolean(),
    last: z.boolean(),
    for: text(40).nullable(),
  })
  .partial();
export type ThingChange = z.input<typeof change>;

/** Saves what one tap changed about a thing, and leaves the rest alone. */
export async function changeThing(
  spaceKey: string,
  itemId: string,
  to: ThingChange,
) {
  const { quantity, category, person_id, ...facts } = change.parse(to);
  const client = db(spaceKey);
  const before = unwrapRow(
    await client
      .from("packing_items")
      .select("category, details")
      .eq("id", id.parse(itemId))
      .single(),
  );
  unwrap(
    await client
      .from("packing_items")
      .update({
        quantity,
        person_id,
        category,
        ...((category || Object.keys(facts).length > 0) && {
          details: withFacts(before, category ?? before.category, facts),
        }),
      })
      .eq("id", itemId),
  );
  refresh();
}

const leg = z.enum(LEGS);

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
) {
  const trip = await getTrip(spaceKey, tripId);
  const where = await placeIn(spaceKey, trip, to);
  unwrap(
    await db(spaceKey)
      .from("packing_items")
      .update(where)
      .in("id", itemIds.parse(ids)),
  );
  refresh();
}

const dropped = z
  .array(z.object({ id, home: z.enum(["left", "used_up"]) }))
  .min(1)
  .max(500);
export type Dropped = z.infer<typeof dropped>;

/** Of things that stay at home: which are ticked for the way there. */
async function tickedForTheWay(
  client: ReturnType<typeof db>,
  ids: string[],
): Promise<string[]> {
  const items = unwrap(
    await client
      .from("packing_items")
      .select("id, trip_id")
      .in("id", ids)
      .eq("packed", true)
      .eq("home_only", false),
  );
  if (items.length === 0) return [];
  const goingHome = unwrap(
    await client
      .from("trips")
      .select("id")
      .in("id", [...new Set(items.map(({ trip_id }) => trip_id))])
      .not("repacking_since", "is", null),
  ).map((trip) => trip.id);
  return items
    .filter(({ trip_id }) => !goingHome.includes(trip_id))
    .map((item) => item.id);
}

/** Of things that stay at home: whose tick came off with saying so. */
async function untickedWithIt(
  client: ReturnType<typeof db>,
  ids: string[],
): Promise<string[]> {
  const items = unwrap(
    await client
      .from("packing_items")
      .select("id, home_at, packed_at")
      .in("id", ids)
      .eq("packed", false)
      .eq("home", "left"),
  );
  return items
    .filter(({ home_at, packed_at }) => home_at && home_at === packed_at)
    .map((item) => item.id);
}

/**
 * Puts things that were not coming back on the list, or with `back` off, takes
 * them off it again. What stays at home is not in the bag either, so its tick
 * goes with it, at the same moment, and comes back with it. With `toPack` a
 * thing comes back still to pack: somebody changed their mind long after.
 */
export async function setComing(
  spaceKey: string,
  things: Dropped,
  back: boolean,
  toPack = false,
) {
  const client = db(spaceKey);
  const rows = dropped.parse(things);
  const at = new Date().toISOString();
  await Promise.all(
    dropped.element.shape.home.options.map(async (home) => {
      const ids = rows.filter((row) => row.home === home).map(({ id }) => id);
      if (ids.length === 0) return;
      const ticks =
        home === "used_up" || (back && toPack)
          ? []
          : await (back ? untickedWithIt : tickedForTheWay)(client, ids);
      unwrap(
        await client
          .from("packing_items")
          .update({ home: back ? null : home, home_at: at })
          .in("id", ids),
      );
      if (ticks.length === 0) return;
      unwrap(
        await client
          .from("packing_items")
          .update({ packed: back, packed_at: at })
          .in("id", ticks),
      );
    }),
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

/** A thing that was deleted, with the looks it was part of. */
type Deleted = { item: PackingItem; looks: OutfitItem[] };

/** Deletes a thing, and gives back what it takes to undo that. */
export async function deletePackingItem(
  spaceKey: string,
  itemId: string,
): Promise<Deleted> {
  const client = db(spaceKey);
  const looks = unwrap(
    await client
      .from("outfit_items")
      .select("*")
      .eq("packing_item_id", id.parse(itemId)),
  );
  const item = unwrapRow(
    await client
      .from("packing_items")
      .delete()
      .eq("id", itemId)
      .select()
      .single(),
  );
  refresh();
  return { item, looks };
}

/** An Undo whose answer got lost is tapped again, and may have arrived. */
const ONCE = { ignoreDuplicates: true };

/** Undo of deleting: the same thing again, in the same looks. */
export async function bringBack(spaceKey: string, { item, looks }: Deleted) {
  const client = db(spaceKey);
  // The database checks every value, and only takes this household's own.
  unwrap(await client.from("packing_items").upsert(item, ONCE));
  if (looks.length > 0) {
    unwrap(await client.from("outfit_items").upsert(looks, ONCE));
  }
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

type NewBag = Database["public"]["Tables"]["bags"]["Insert"];

/** Puts a new bag in, once under `as`, and returns its id. */
async function insertBag(spaceKey: string, bag: NewBag, as?: string) {
  const { name, kind } = bag;
  const bags = () => db(spaceKey).from("bags");
  const added = await addOnce(
    as,
    (id) => bags().insert({ ...bag, id }),
    (id) => bags().select("id").match({ id, name, kind }).maybeSingle(),
  );
  return added.id;
}

/** Saves a new bag to the household, ready for any trip. */
export async function saveBag(
  spaceKey: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(bagForm, formData);
  if ("failure" in parsed) return parsed.failure;
  const space = await getSpace(spaceKey);
  const pockets = parsePockets(parsed.data.pockets);
  await insertBag(
    spaceKey,
    { ...parsed.data, pockets, space_id: space.id },
    parsed.as,
  );
  refresh();
  return ok;
}

const bagChanges = z
  .object({
    name: text(40),
    kind: z.enum(BAG_KIND_VALUES),
    color: z.enum(BAG_COLOR_VALUES).nullable(),
    person_id: id.nullable(),
    pockets: z.array(z.string()),
  })
  .partial();
export type BagChanges = z.input<typeof bagChanges>;

/**
 * Changes a bag itself, on every trip it is on. Things in it follow a new
 * name, and things in a pocket that is taken away sit loose in the bag.
 * It only writes what is given, so two people can change one bag at once.
 */
export async function changeBag(
  spaceKey: string,
  bagId: string,
  changes: BagChanges,
) {
  const { pockets: typed, ...rest } = bagChanges.parse(changes);
  const pockets = typed && parsePockets(typed.join(","));
  const client = db(spaceKey);
  // It throws when somebody has deleted the bag meanwhile.
  unwrapRow(
    await client
      .from("bags")
      .update(pockets ? { ...rest, pockets } : rest)
      .eq("id", id.parse(bagId))
      .select("id")
      .single(),
  );
  if (rest.name) {
    unwrap(
      await client
        .from("packing_items")
        .update({ bag: rest.name })
        .eq("bag_id", bagId),
    );
  }
  if (pockets) {
    const inside = unwrap(
      await client
        .from("packing_items")
        .select("id, pocket")
        .eq("bag_id", bagId),
    );
    const loose = inside
      .filter((row) => row.pocket && !pockets.includes(row.pocket))
      .map((row) => row.id);
    if (loose.length > 0) {
      unwrap(
        await client
          .from("packing_items")
          .update({ pocket: null })
          .in("id", loose),
      );
    }
  }
  refresh();
}

/**
 * Makes a bag with one tap, named after its kind. With a trip it comes along:
 * on its own, or in a bag that is coming. It belongs to whoever holds this
 * device, unless an owner is given. `as` is the id it gets, made on the phone:
 * see `sendOnce`.
 */
export async function makeBag(
  spaceKey: string,
  tripId: string | null,
  kind: BagKind,
  {
    inside = null,
    owner,
    as,
  }: { inside?: string | null; owner?: string | null; as?: string } = {},
): Promise<Pick<Bag, "id" | "name">> {
  const client = db(spaceKey);
  const [space, trip, me, people, saved] = await Promise.all([
    getSpace(spaceKey),
    tripId ? getTrip(spaceKey, tripId) : null,
    getMe(spaceKey),
    listPeople(spaceKey),
    client.from("bags").select("id, name, kind, color").then(unwrap),
  ]);
  const holder = me ?? (people.length === 1 ? people[0] : null);
  // Sent again, it is among them already, and is no reason for a "Tote 2".
  const others = saved.filter((bag) => bag.id !== as);
  const bag = newBag(z.enum(BAG_KIND_VALUES).parse(kind), others);
  const person_id = id
    .nullable()
    .parse(owner === undefined ? (holder?.id ?? null) : owner);
  const bagId = await insertBag(
    spaceKey,
    { ...bag, person_id, space_id: space.id },
    id.optional().parse(as),
  );
  if (trip) {
    unwrap(
      await client.from("trip_bags").upsert(
        {
          trip_id: trip.id,
          bag_id: bagId,
          space_id: trip.space_id,
          inside: await bagAround(spaceKey, trip.id, inside),
        },
        { ignoreDuplicates: true },
      ),
    );
  }
  refresh();
  return { id: bagId, name: bag.name };
}

/** The bag small ones can go in: a big one that is coming on this trip. */
async function bagAround(
  spaceKey: string,
  tripId: string,
  inside: string | null,
): Promise<string | null> {
  if (!inside) return null;
  const client = db(spaceKey);
  const [bags, coming] = await Promise.all([
    client.from("bags").select("id, kind").eq("id", id.parse(inside)),
    client
      .from("trip_bags")
      .select("bag_id")
      .eq("trip_id", tripId)
      .eq("bag_id", inside),
  ]);
  const [bag] = unwrap(bags);
  return bag && !goesInBag(bag) && unwrap(coming).length > 0 ? bag.id : null;
}

const leftIn = z.object({
  things: z
    .array(z.object({ id, pocket: z.string().max(40).nullable() }))
    .max(500),
  bags: z.array(id).max(50),
  fellTo: id.nullable(),
});

/**
 * Brings a saved bag on this trip, on its own or in one that is coming. With
 * what was in it when it was left at home, that goes back in, except for what
 * was put somewhere else since.
 */
export async function bringBag(
  spaceKey: string,
  tripId: string,
  bagId: string,
  inside: string | null = null,
  held?: LeftIn,
) {
  const trip = await getTrip(spaceKey, tripId);
  const place = await placeIn(spaceKey, trip, { bagId: id.parse(bagId) });
  if (held) await refill(spaceKey, trip.id, place, leftIn.parse(held));
  if (inside) await putBagIn(spaceKey, tripId, [bagId], inside);
  else refresh();
}

/** Puts things and small bags back in a bag, if they still are where they fell. */
async function refill(
  spaceKey: string,
  tripId: string,
  { bag_id, bag }: Placement,
  { things, bags, fellTo }: LeftIn,
) {
  const client = db(spaceKey);
  const pockets = new Map<string | null, string[]>();
  for (const thing of things) {
    pockets.set(thing.pocket, [...(pockets.get(thing.pocket) ?? []), thing.id]);
  }
  for (const [pocket, ids] of pockets) {
    const back = client
      .from("packing_items")
      .update({ bag_id, bag, pocket })
      .eq("trip_id", tripId)
      .in("id", ids);
    unwrap(
      await (fellTo ? back.eq("bag_id", fellTo) : back.is("bag_id", null)),
    );
  }
  if (bags.length > 0) {
    unwrap(
      await client
        .from("trip_bags")
        .update({ inside: bag_id })
        .eq("trip_id", tripId)
        .in("bag_id", bags)
        .is("inside", null),
    );
  }
}

/**
 * Puts bags in another one, with everything in them, or takes them out again
 * to go by themselves. Only small bags and garment bags go in another one.
 */
export async function putBagIn(
  spaceKey: string,
  tripId: string,
  bagIds: string[],
  inside: string | null,
) {
  const client = db(spaceKey);
  const small = unwrap(
    await client
      .from("bags")
      .select("id, kind")
      .in("id", z.array(id).min(1).max(50).parse(bagIds)),
  )
    .filter(goesInBag)
    .map((bag) => bag.id);
  const around = await bagAround(spaceKey, id.parse(tripId), inside);
  unwrap(
    await client
      .from("trip_bags")
      .update({ inside: around })
      .eq("trip_id", tripId)
      .in("bag_id", small),
  );
  refresh();
}

/**
 * Leaves a bag at home for this trip. The bag stays saved. What was in it for
 * this trip goes in the bag it was lying in, or else back to "not in a bag
 * yet", and the small bags that lay in it go by themselves.
 */
export async function leaveBagBehind(
  spaceKey: string,
  tripId: string,
  bagId: string,
) {
  const client = db(spaceKey);
  await emptyBag(spaceKey, id.parse(bagId), [id.parse(tripId)]);
  unwrap(
    await client
      .from("trip_bags")
      .delete()
      .eq("trip_id", tripId)
      .eq("bag_id", bagId),
  );
  refresh();
}

/** Puts what is in a bag on these trips in the one around it, or in none. */
async function emptyBag(spaceKey: string, bagId: string, tripIds: string[]) {
  const client = db(spaceKey);
  const packed = unwrap(
    await client
      .from("trip_bags")
      .select("trip_id, inside")
      .eq("bag_id", bagId)
      .in("trip_id", tripIds),
  );
  const around = new Map(packed.map((row) => [row.trip_id, row.inside]));
  const into = [...new Set(packed.flatMap((row) => row.inside ?? []))];
  const bags =
    into.length > 0
      ? unwrap(await client.from("bags").select("id, name").in("id", into))
      : [];
  for (const bag of [...bags, null]) {
    const trips = tripIds.filter(
      (trip) => (around.get(trip) ?? null) === (bag?.id ?? null),
    );
    if (trips.length === 0) continue;
    unwrap(
      await client
        .from("packing_items")
        .update(bag ? { bag_id: bag.id, bag: bag.name, pocket: null } : NO_BAG)
        .eq("bag_id", bagId)
        .in("trip_id", trips),
    );
  }
}

/** A deleted bag, with the trips it was on and what was in it. */
type DeletedBag = {
  bag: Bag;
  on: TripBag[];
  /** Bags that lay in it. */
  held: Pick<TripBag, "trip_id" | "bag_id">[];
  inside: Pick<PackingItem, "id" | "bag" | "pocket">[];
};

/**
 * Deletes a bag, and gives back what it takes to undo that. On trips still to
 * come its things go in the bag around it or back to "not in a bag"; trips
 * that are over keep the bag's name as words, so an old list still reads the
 * way it was packed.
 */
export async function deleteBag(
  spaceKey: string,
  bagId: string,
): Promise<DeletedBag> {
  const client = db(spaceKey);
  id.parse(bagId);
  // The server keeps world time: a day's grace, so a trip ending tonight at
  // home is not taken for one that is over.
  const yesterday = addDays(new Date().toISOString().slice(0, 10), -1);
  const [bag, on, held, inside, current] = await Promise.all([
    client.from("bags").select("*").eq("id", bagId).single().then(unwrapRow),
    client.from("trip_bags").select("*").eq("bag_id", bagId).then(unwrap),
    client
      .from("trip_bags")
      .select("trip_id, bag_id")
      .eq("inside", bagId)
      .then(unwrap),
    client
      .from("packing_items")
      .select("id, bag, pocket")
      .eq("bag_id", bagId)
      .then(unwrap),
    client.from("trips").select("id").gte("end_date", yesterday).then(unwrap),
  ]);
  if (current.length > 0) {
    await emptyBag(
      spaceKey,
      bagId,
      current.map((trip) => trip.id),
    );
  }
  // The link on the remaining items empties itself when the bag goes.
  unwrap(await client.from("bags").delete().eq("id", bagId));
  refresh();
  return { bag, on, held, inside };
}

/** Undo of deleting a bag: the same bag, on its trips, with its things. */
export async function bringBagBack(
  spaceKey: string,
  { bag, on, held, inside }: DeletedBag,
) {
  const client = db(spaceKey);
  // The database checks every value, and only takes this household's own.
  unwrap(await client.from("bags").upsert(bag, ONCE));
  if (on.length > 0) unwrap(await client.from("trip_bags").upsert(on, ONCE));
  for (const { trip_id, bag_id } of held) {
    unwrap(
      await client
        .from("trip_bags")
        .update({ inside: bag.id })
        .eq("trip_id", trip_id)
        .eq("bag_id", bag_id),
    );
  }
  const pockets = new Map<string | null, string[]>();
  for (const item of inside) {
    pockets.set(item.pocket, [...(pockets.get(item.pocket) ?? []), item.id]);
  }
  for (const [pocket, ids] of pockets) {
    unwrap(
      await client
        .from("packing_items")
        .update({ bag_id: bag.id, bag: bag.name, pocket })
        .in("id", ids),
    );
  }
  refresh();
}
