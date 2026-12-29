/** From what she said yes to, to what is saved. */
import type { NewPlan } from "@/features/add-plan/actions";
import { newPlanFrom } from "@/features/add-plan/new-plan";
import type { PlanChange } from "@/features/itinerary/change-plan";
import type { Leg } from "@/features/packing/leg";
import { typedAs } from "@/features/packing/starters";
import type { Reached } from "./meant";
import type { Step, ThingToPack } from "./steps";

/** Things of one person, by the bag they go in, as `addThings` takes them. */
type ToPack = {
  who: string | null;
  to: { bagId: string | null; things: string }[];
};

/** One thing to save. `carry-out.ts` has what saves each, and its undo. */
export type Deed =
  | { do: "plan"; plan: NewPlan }
  | { do: "change"; id: string; change: PlanChange }
  | { do: "drop"; id: string }
  | ({ do: "pack"; isPacked: boolean } & ToPack)
  /** Got on the trip, so only on the list for going home. */
  | ({ do: "get" } & ToPack)
  | { do: "place"; ids: string[]; bagId: string }
  | { do: "leave"; ids: string[] }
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
    return isGot ? { do: "get", who, to } : { do: "pack", who, to, isPacked };
  });
}

const idsOf = (some: { id: string }[]) => some.map(({ id }) => id);

/** What all the steps come to, in the order they are saved. */
export function deedsFor(
  steps: Step[],
  leg: Leg,
): { deeds: Deed[]; taps: Taps } {
  const deeds: Deed[] = [];
  const taps: Taps = { ticks: [], reached: [] };
  for (const step of steps) {
    switch (step.do) {
      case "plan":
        deeds.push({ do: "plan", plan: newPlanFrom(step.draft) });
        break;
      case "change":
        deeds.push({ do: "change", id: step.was.id, change: step.change });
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
  deeds.push(...toPack(steps.filter((step) => step.do === "pack")));
  return { deeds, taps };
}
