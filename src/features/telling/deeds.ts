/** From what she said yes to, to what is saved. */
import type { NewPlan } from "@/features/add-plan/actions";
import { newPlanFrom } from "@/features/add-plan/new-plan";
import type { PlanChange } from "@/features/itinerary/change-plan";
import { looseTimeStart } from "@/features/itinerary/loose-time";
import type { OutfitFor } from "@/features/outfits/actions";
import type { Restyled } from "@/features/outfits/croquis/restyle";
import type { Leg } from "@/features/packing/leg";
import { typedAs } from "@/features/packing/starters";
import type { PackingCategory } from "@/lib/database.types";
import type { Reached } from "./meant";
import {
  type Dressing,
  isSameLook,
  isSamePlan,
  type PlanToAdd,
  type Step,
  type ThingToPack,
} from "./steps";

/** Things of one person, by the bag they go in, as `addThings` takes them. */
type ToPack = {
  who: string | null;
  to: { bagId: string | null; things: string }[];
  /** The group of what the app doesn't know by its name, by that name. */
  groups?: Groups;
};

export type Groups = Record<string, PackingCategory>;

/** All that goes on one look and comes off it. */
export type ToWear = {
  /** The look and its choice, or null for a new one. */
  look: { id: string; choice: number | null } | null;
  /** What a new one is for. A plan saved with it is that deed, by number. */
  to: OutfitFor | { deed: number };
  who: string | null;
  on: string[];
  off: string[];
  made: string[];
};

/** A deed as it is sent, with the id that anything new gets: see `sendOnce`. */
export type SentDeed = Deed & { as?: string };

/** One thing to save. `carry-out.ts` has what saves each, and its undo. */
export type Deed =
  | { do: "plan"; plan: NewPlan }
  /** `noteWas` is the note that `change.notes` was made from. */
  | { do: "change"; id: string; change: PlanChange; noteWas?: string }
  | { do: "drop"; id: string }
  | ({ do: "pack"; isPacked: boolean } & ToPack)
  /** Got on the trip, so only on the list for going home. */
  | ({ do: "get" } & ToPack)
  | { do: "place"; ids: string[]; bagId: string }
  | { do: "amount"; id: string; quantity: number }
  | { do: "leave"; ids: string[] }
  | ({ do: "wear" } & ToWear)
  | ({ do: "restyle"; id: string } & Restyled)
  | { do: "todo"; title: string; due: string | null };

/**
 * What a phone keeps and sends by itself, with or without signal: ticks, and
 * where they have got to.
 */
export type Taps = {
  ticks: { ids: string[]; isPacked: boolean }[];
  reached: { planId: string; step: Reached; day: string }[];
};

/** Things that are saved in one go: the same person's, packed alike. */
const alike = ({ who, isPacked, isGot }: ThingToPack) =>
  JSON.stringify([who, isPacked, isGot]);

function toPack(things: ThingToPack[]): Deed[] {
  const groups = new Map<string, ThingToPack[]>();
  for (const thing of things) {
    const key = alike(thing);
    groups.set(key, [...(groups.get(key) ?? []), thing]);
  }
  return [...groups.values()].map((some) => {
    const [{ who, isPacked, isGot }] = some;
    const bags = [...new Set(some.map(({ bag }) => bag?.id ?? null))];
    const to = bags.map((bagId) => ({
      bagId,
      things: typedAs(some.filter(({ bag }) => (bag?.id ?? null) === bagId)),
    }));
    const known = some.flatMap(({ name, group }) =>
      group ? [[name, group] as const] : [],
    );
    const inGroups = known.length > 0 && {
      groups: Object.fromEntries(known),
    };
    const all = { who, to, ...inGroups };
    return isGot ? { do: "get", ...all } : { do: "pack", ...all, isPacked };
  });
}

const idsOf = (some: { id: string }[]) => some.map(({ id }) => id);

/** Pieces told one after the other, for one look: "and the gold heels". */
function together(first: Dressing, then: Dressing): Dressing {
  const isIn = (some: { id: string }[], { id }: { id: string }) =>
    some.some((one) => one.id === id);
  return {
    ...first,
    on: [...first.on.filter((one) => !isIn(then.off, one)), ...then.on],
    off: [...first.off, ...then.off].filter(
      (one, at, all) =>
        !isIn(then.on, one) &&
        all.findIndex(({ id }) => id === one.id) === at &&
        // Put on and taken off again, it was never on.
        !(isIn(first.on, one) && !isIn(first.off, one)),
    ),
    made: [...new Set([...first.made, ...then.made])],
  };
}

/** Where a new look goes, now that it is known which plans are kept. */
function wornFor(to: Dressing["for"], kept: PlanToAdd[]): ToWear["to"] {
  if (!to) return null;
  if ("plan" in to) return to.plan.id;
  if (!("told" in to)) return to;
  const at = kept.findIndex((plan) => isSamePlan(plan, to.told));
  if (at >= 0) return { deed: at };
  // That plan was left out, so the look keeps to its day.
  const { near, draft } = to.told;
  const { when } = draft;
  return {
    day: draft.day ?? near,
    place:
      when && "at" in when
        ? when.at
        : looseTimeStart(when && "part" in when ? when.part : "morning"),
  };
}

function toWear(steps: Dressing[], kept: PlanToAdd[]): Deed[] {
  const looks: Dressing[] = [];
  for (const step of steps) {
    const at = looks.findIndex((one) => isSameLook(one, step));
    if (at < 0) looks.push(step);
    else looks[at] = together(looks[at], step);
  }
  return looks.map(({ look, who, on, off, made, for: to }) => ({
    do: "wear",
    look: look && { id: look.id, choice: look.choice },
    to: look ? null : wornFor(to, kept),
    who,
    on: idsOf(on),
    off: idsOf(off),
    made,
  }));
}

/** What all the steps come to, in the order they are saved. */
export function deedsFor(
  steps: Step[],
  leg: Leg,
): { deeds: Deed[]; taps: Taps } {
  // New plans come first, so that a look can say which of them it is for.
  const plans = steps.filter((step) => step.do === "plan");
  const deeds: Deed[] = plans.map(({ draft }) => ({
    do: "plan",
    plan: newPlanFrom(draft),
  }));
  const taps: Taps = { ticks: [], reached: [] };
  for (const step of steps) {
    switch (step.do) {
      case "change":
        deeds.push({
          do: "change",
          id: step.was.id,
          change: step.change,
          ...(step.change.notes !== undefined && {
            noteWas: step.was.notes ?? "",
          }),
        });
        break;
      case "drop":
        deeds.push({ do: "drop", id: step.plan.id });
        break;
      case "place":
        deeds.push({
          do: "place",
          ids: idsOf(step.items),
          bagId: step.bag.id,
        });
        break;
      case "amount":
        deeds.push({
          do: "amount",
          id: step.item.id,
          quantity: step.quantity,
        });
        break;
      case "leave": {
        deeds.push({ do: "leave", ids: idsOf(step.items) });
        // On the way there, what is ticked is in the bag, whatever else is said.
        const packed = step.items.filter((item) => item.packed);
        if (leg === "out" && packed.length > 0) {
          taps.ticks.push({ ids: idsOf(packed), isPacked: false });
        }
        break;
      }
      case "tick": {
        const { items, bag, isPacked } = step;
        const elsewhere = items.filter(({ bag_id }) => bag_id !== bag?.id);
        if (bag && elsewhere.length > 0) {
          deeds.push({ do: "place", ids: idsOf(elsewhere), bagId: bag.id });
        }
        const other = items.filter((item) => item.packed !== isPacked);
        if (other.length > 0) taps.ticks.push({ ids: idsOf(other), isPacked });
        break;
      }
      case "restyle": {
        const { item, name, look } = step;
        deeds.push({ do: "restyle", id: item.id, name, look });
        break;
      }
      case "todo":
        deeds.push({ do: "todo", title: step.title, due: step.due });
        break;
      case "reach":
        taps.reached.push({
          planId: step.plan.id,
          step: step.step,
          day: step.day,
        });
        break;
    }
  }
  deeds.push(
    ...toPack(steps.filter((step) => step.do === "pack")),
    // Last, when all that can be worn is on the list.
    ...toWear(
      steps.filter((step) => step.do === "wear"),
      plans,
    ),
  );
  return { deeds, taps };
}
