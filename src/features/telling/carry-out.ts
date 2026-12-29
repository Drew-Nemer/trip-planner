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
import * as packing from "@/features/packing/actions";
import { forLeg, type Leg, legOf, placeOf } from "@/features/packing/leg";
import { listPackingItems } from "@/features/packing/queries";
import { addTodo, deleteTodo } from "@/features/todos/actions";
import { getTrip } from "@/features/trips/queries";
import type { Deed } from "./deeds";

type On = { spaceKey: string; tripId: string };

/** What each deed leaves behind to be undone with. */
type Was = {
  plan: Inserted;
  change: PlanBefore;
  drop: RemovedPlan;
  pack: Packed;
  get: string[];
  place: { leg: Leg; places: ReturnType<typeof placeOf>[] };
  leave: string[];
  todo: string | null;
};

type Do = Deed["do"];
type DeedOf<One extends Do> = Extract<Deed, { do: One }>;

/** A deed that was done, with what takes it back. */
export type DoneDeed = { [One in Do]: { do: One; was: Was[One] } }[Do];

/** Can't be done, in words to show. Nothing of the rest is kept either. */
export class Refused extends Error {}

const isLeft = (ids: string[]) =>
  ids.map((id) => ({ id, home: "left" }) as const);

/**
 * What saves each deed, and what takes it back. All of it is what the rest of
 * the app saves with, so a plan that was told is a plan like any other.
 */
const CARRY: {
  [One in Do]: {
    save: (on: On, deed: DeedOf<One>) => Promise<Was[One]>;
    undo: (on: On, was: Was[One]) => Promise<unknown>;
  };
} = {
  plan: {
    save: ({ spaceKey, tripId }, { plan }) => addPlan(spaceKey, tripId, plan),
    undo: ({ spaceKey, tripId }, was) => takeBack(spaceKey, tripId, was),
  },
  change: {
    save: async ({ spaceKey }, { id, change }) => {
      const changed = await changePlan(spaceKey, id, change);
      if (!changed.ok) throw new Refused(changed.error);
      return changed.before;
    },
    undo: async ({ spaceKey }, was) => {
      if (was.length > 0) await putBackPlans(spaceKey, was);
    },
  },
  drop: {
    save: ({ spaceKey }, { id }) => removePlan(spaceKey, id),
    undo: ({ spaceKey }, was) => restorePlan(spaceKey, was),
  },
  pack: {
    save: ({ spaceKey, tripId }, { who, to }) =>
      addThings(spaceKey, tripId, who, to),
    undo: ({ spaceKey }, was) => takeThingsOut(spaceKey, was),
  },
  get: {
    save: ({ spaceKey, tripId }, { who, to }) =>
      packing.addThings(spaceKey, tripId, who, to, "home"),
    undo: async ({ spaceKey }, was) => {
      if (was.length > 0) await packing.removeItems(spaceKey, was);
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
  todo: {
    save: ({ spaceKey, tripId }, { title, due }) =>
      addTodo(spaceKey, tripId, title, due),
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

const save = async <One extends Do>(on: On, deed: DeedOf<One> & { do: One }) =>
  ({ do: deed.do, was: await CARRY[deed.do].save(on, deed) }) as DoneDeed;

const undo = <One extends Do>(on: On, done: { do: One; was: Was[One] }) =>
  CARRY[done.do].undo(on, done.was);

/** Takes everything back, the last first. */
export async function undoAll(on: On, done: DoneDeed[]) {
  for (const one of [...done].reverse()) await undo(on, one);
}

/**
 * Does one deed after the other. All of them are kept or none: if one can't
 * be done, those before it are taken back.
 */
export async function doAll(
  on: On,
  deeds: Deed[],
): Promise<{ done: DoneDeed[]; toTick: string[] }> {
  const done: DoneDeed[] = [];
  const ticked: string[] = [];
  try {
    for (const deed of deeds) {
      const one = await save(on, deed);
      done.push(one);
      ticked.push(...toTick(deed, one));
    }
  } catch (error) {
    await undoAll(on, done);
    throw error;
  }
  return { done, toTick: ticked };
}
