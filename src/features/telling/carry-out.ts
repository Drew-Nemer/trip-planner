import "server-only";
import {
  addPlan,
  addThings,
  type Packed,
  takeBack,
  takeThingsOut,
} from "@/features/add-plan/actions";
import {
  type RemovedPlan,
  removePlan,
  restorePlan,
} from "@/features/itinerary/actions";
import { changePlan, putBackPlans } from "@/features/itinerary/change-actions";
import type { PlanBefore } from "@/features/itinerary/change-plan";
import type { Inserted } from "@/features/itinerary/insert-plan";
import {
  addOutfit,
  addPieces,
  deleteOutfit,
  forgetPieces,
  type OutfitFor,
  swapPieces,
} from "@/features/outfits/actions";
import { readChanges } from "@/features/outfits/croquis/details";
import type { Restyled } from "@/features/outfits/croquis/restyle";
import { setPieceLook } from "@/features/outfits/look-actions";
import * as packing from "@/features/packing/actions";
import { forLeg, type Leg, legOf, placeOf } from "@/features/packing/leg";
import { listPackingItems } from "@/features/packing/queries";
import { nameKey } from "@/features/packing/words";
import { addTodo, deleteTodo } from "@/features/todos/actions";
import { getTrip } from "@/features/trips/queries";
import { db, unwrap } from "@/lib/db";
import { type PutBack, staysIn } from "@/lib/stays";
import type { Deed, Groups, SentDeed, ToWear } from "./deeds";

type On = { spaceKey: string; tripId: string };

/** A look as it was changed. */
type Dressed = Pick<ToWear, "on" | "off"> & {
  id: string;
  choice: number | null;
  isNew: boolean;
  /** The pieces that went on the packing list for it. */
  made: string[];
};

/** What each deed leaves behind to be undone with. */
type Was = {
  plan: Inserted;
  change: PlanBefore;
  /** Null when it was off the plan already. */
  drop: RemovedPlan | null;
  pack: Packed;
  get: string[];
  place: { leg: Leg; places: ReturnType<typeof placeOf>[] };
  amount: { id: string; quantity: number }[];
  leave: string[];
  wear: Dressed;
  restyle: { id: string } & Restyled;
  todo: string | null;
};

type Do = Deed["do"];
type DeedOf<One extends Do> = Extract<Deed, { do: One }> & { as?: string };

/** A deed that was done, with what takes it back. */
export type DoneDeed = { [One in Do]: { do: One; was: Was[One] } }[Do];

/** Can't be done, in words to show. Nothing of the rest is kept either. */
export class Refused extends Error {}

const isLeft = (ids: string[]) =>
  ids.map((id) => ({ id, home: "left" }) as const);

/**
 * Files what the app doesn't know by its name. It is saved by now, so what
 * can't be filed only stays under "Other".
 */
async function putInGroups(spaceKey: string, ids: string[], groups?: Groups) {
  if (!groups || ids.length === 0) return;
  const client = db(spaceKey);
  const known = new Map(
    Object.entries(groups).map(([name, group]) => [nameKey(name), group]),
  );
  const { data, error } = await client
    .from("packing_items")
    .select("id, name, category")
    .in("id", ids);
  if (error) return;
  const byGroup = Map.groupBy(
    data.filter(({ category }) => category === "other"),
    ({ name }) => known.get(nameKey(name)),
  );
  await Promise.all(
    [...byGroup].map(([category, some]) =>
      category
        ? client
            .from("packing_items")
            .update({ category })
            .in(
              "id",
              some.map(({ id }) => id),
            )
        : null,
    ),
  );
}

/** The plan or the day a new look is for, with the plan's id once it has one. */
function outfitFor(to: ToWear["to"], done: DoneDeed[]): OutfitFor {
  if (to === null || typeof to === "string" || !("deed" in to)) return to;
  const plan = done[to.deed];
  if (plan?.do !== "plan") return null;
  return plan.was.did === "added" ? plan.was.ids[0] : plan.was.id;
}

/** Takes a look back to how it was, or away if it is new. */
async function undress(
  { spaceKey }: On,
  { id, choice, isNew, on, off, made }: Dressed,
) {
  if (isNew) await deleteOutfit(spaceKey, id);
  else await swapPieces(spaceKey, id, [...on, ...made], off, choice);
  if (made.length > 0) await forgetPieces(spaceKey, id, made);
}

/**
 * What saves each deed, and what takes it back. All of it is what the rest of
 * the app saves with, so a plan that was told is a plan like any other.
 */
const CARRY: {
  [One in Do]: {
    save: (
      on: On,
      deed: DeedOf<One>,
      /** Those before it. */
      done: DoneDeed[],
    ) => Promise<Was[One]>;
    undo: (on: On, was: Was[One]) => Promise<unknown>;
  };
} = {
  plan: {
    save: ({ spaceKey, tripId }, { plan, as }) =>
      addPlan(spaceKey, tripId, plan, as),
    undo: ({ spaceKey, tripId }, was) => takeBack(spaceKey, tripId, was),
  },
  change: {
    save: async ({ spaceKey }, { id, change, noteWas }) => {
      const changed = await changePlan(
        spaceKey,
        id,
        change,
        undefined,
        noteWas,
      );
      if (!changed.ok) throw new Refused(changed.error);
      return changed.before;
    },
    undo: async ({ spaceKey }, was) => {
      if (was.length > 0) return putBackPlans(spaceKey, was);
    },
  },
  drop: {
    save: async ({ spaceKey }, { id }) => {
      const there = unwrap(
        await db(spaceKey).from("activities").select("id").eq("id", id),
      );
      return there.length > 0 ? removePlan(spaceKey, id) : null;
    },
    undo: async ({ spaceKey }, was) => {
      if (was) await restorePlan(spaceKey, was);
    },
  },
  pack: {
    save: async ({ spaceKey, tripId }, { who, to, groups }) => {
      const did = await addThings(spaceKey, tripId, who, to);
      await putInGroups(spaceKey, did.added, groups);
      return did;
    },
    undo: ({ spaceKey }, was) => takeThingsOut(spaceKey, was),
  },
  get: {
    save: async ({ spaceKey, tripId }, { who, to, groups }) => {
      const added = await packing.addThings(spaceKey, tripId, who, to, "home");
      await putInGroups(spaceKey, added, groups);
      return added;
    },
    undo: async ({ spaceKey }, was) => {
      if (was.length > 0) await packing.removeItems(spaceKey, was);
    },
  },
  amount: {
    save: async ({ spaceKey, tripId }, { id, quantity }) => {
      const items = await listPackingItems(spaceKey, tripId);
      const was = items.filter((item) => item.id === id);
      await packing.setAmounts(
        spaceKey,
        was.map((item) => ({ id: item.id, quantity })),
      );
      return was.map((item) => ({ id: item.id, quantity: item.quantity }));
    },
    undo: async ({ spaceKey }, was) => {
      if (was.length > 0) await packing.setAmounts(spaceKey, was);
    },
  },
  place: {
    save: async ({ spaceKey, tripId }, { ids, bagId }) => {
      const [trip, items] = await Promise.all([
        getTrip(spaceKey, tripId),
        listPackingItems(spaceKey, tripId),
      ]);
      const leg = legOf(trip);
      const places = forLeg(items, leg)
        .filter(({ id }) => ids.includes(id))
        .map(placeOf);
      await packing.moveItems(spaceKey, tripId, ids, { bagId });
      return { leg, places };
    },
    undo: async ({ spaceKey }, { leg, places }) => {
      if (places.length > 0) await packing.restoreItems(spaceKey, places, leg);
    },
  },
  leave: {
    save: async ({ spaceKey }, { ids }) => {
      await packing.setComing(spaceKey, isLeft(ids), false);
      return ids;
    },
    undo: ({ spaceKey }, was) => packing.setComing(spaceKey, isLeft(was), true),
  },
  wear: {
    save: async (trip, { look, to, who, on, off, made, as }, done) => {
      const { spaceKey, tripId } = trip;
      const was: Dressed = {
        id:
          look?.id ??
          (await addOutfit(spaceKey, tripId, outfitFor(to, done), who, "", as)),
        choice: look?.choice ?? null,
        isNew: look === null,
        on,
        off,
        made: [],
      };
      const { id, choice } = was;
      try {
        if (on.length + off.length > 0) {
          await swapPieces(spaceKey, id, off, on, choice);
        }
        if (made.length > 0) {
          was.made = await addPieces(
            spaceKey,
            id,
            made.join(", "),
            undefined,
            choice,
          );
        }
      } catch (error) {
        await undress(trip, was);
        throw error;
      }
      return was;
    },
    undo: undress,
  },
  restyle: {
    save: async ({ spaceKey, tripId }, { id, name, look }) => {
      const items = await listPackingItems(spaceKey, tripId);
      const was = items.find((item) => item.id === id);
      if (!was) throw new Refused("That piece is not on the list any more.");
      await setPieceLook(spaceKey, id, { name, look });
      return { id, name: was.name, look: readChanges(was.look) };
    },
    undo: ({ spaceKey }, { id, ...was }) => setPieceLook(spaceKey, id, was),
  },
  todo: {
    save: ({ spaceKey, tripId }, { title, due, as }) =>
      addTodo(spaceKey, tripId, title, due, as),
    undo: async ({ spaceKey }, was) => {
      if (was) await deleteTodo(spaceKey, was);
    },
  },
};

/** What is in the bag and isn't ticked yet, for the phone to tick. */
function toTick(deed: Deed, done: DoneDeed): string[] {
  if (deed.do !== "pack" || !deed.isPacked || done.do !== "pack") return [];
  const { added, before } = done.was;
  const open = before.places.filter(({ packed }) => !packed);
  return [...added, ...open.map(({ id }) => id)];
}

const save = async <One extends Do>(
  on: On,
  deed: DeedOf<One> & { do: One },
  done: DoneDeed[],
) =>
  ({ do: deed.do, was: await CARRY[deed.do].save(on, deed, done) }) as DoneDeed;

const undo = <One extends Do>(on: On, done: { do: One; was: Was[One] }) =>
  CARRY[done.do].undo(on, done.was);

/** Takes everything back, the last first. */
export async function undoAll(on: On, done: DoneDeed[]): Promise<PutBack> {
  const stays: (string | null)[] = [];
  for (const one of [...done].reverse()) {
    stays.push(staysIn(await undo(on, one)));
  }
  return { stays: stays.filter(Boolean).join(". ") || null };
}

/**
 * Does one deed after the other. All of them are kept or none: if one can't
 * be done, those before it are taken back.
 */
export async function doAll(
  on: On,
  deeds: SentDeed[],
): Promise<{ done: DoneDeed[]; toTick: string[] }> {
  const done: DoneDeed[] = [];
  const ticked: string[] = [];
  try {
    for (const deed of deeds) {
      const one = await save(on, deed, done);
      done.push(one);
      ticked.push(...toTick(deed, one));
    }
  } catch (error) {
    await undoAll(on, done);
    throw error;
  }
  return { done, toTick: ticked };
}
