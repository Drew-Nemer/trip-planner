import type { Draft, Picks } from "@/features/add-plan/draft";
import type { PlanChange } from "@/features/itinerary/change-plan";
import type { Restyled } from "@/features/outfits/croquis/restyle";
import type {
  Activity,
  Bag,
  PackingCategory,
  PackingItem,
} from "@/lib/database.types";
import type { Reached } from "./meant";

export type BagNamed = Pick<Bag, "id" | "name">;

/** "Everything except my charger": shown too, so she sees that it stays out. */
type AllBut = { items: PackingItem[]; without?: PackingItem[] };

/**
 * Everything that telling can do, and nothing else. Each is one thing on the
 * list she looks over, and is saved by what saves it everywhere else: see
 * `carry-out.ts`. To teach it something new, add it here, there, and where
 * `work-out.ts` finds out what is meant.
 */
export type Step =
  | PlanToAdd
  | { do: "change"; was: Activity; now: Activity; change: PlanChange }
  /** Off the plan. */
  | { do: "drop"; plan: Activity }
  | ThingToPack
  /** In the bag, or out of it again. */
  | ({
      do: "tick";
      isPacked: boolean;
      bag?: BagNamed;
      /** Named as what isn't in, beside "everything". */
      isLeftOut?: true;
    } & AllBut)
  | ({ do: "place"; bag: BagNamed } & AllBut)
  /** Another number of it. */
  | { do: "amount"; item: PackingItem; quantity: number }
  /** Not coming along. */
  | { do: "leave"; items: PackingItem[] }
  | Dressing
  /** The same piece, drawn and called another way. */
  | ({ do: "restyle"; item: PackingItem } & Restyled)
  | { do: "todo"; title: string; due: string | null }
  /** Checked in, checked out, or there. */
  | { do: "reach"; plan: Activity; step: Reached; day: string };

/** A new plan: her line, what was picked for it, and how it reads so far. */
export type PlanToAdd = {
  do: "plan";
  line: string;
  near: string;
  picks: Picks;
  /** What else was said about it, beside what stands in the line. */
  note?: string;
  draft: Draft;
  /** The day she named is not on the trip, so one is to be picked. */
  outside: string | null;
};

export type ThingToPack = {
  do: "pack";
  name: string;
  quantity: number;
  /** A person, nobody in particular, or everyone; see `EACH_PERSON`. */
  who: string | null;
  bag: BagNamed | null;
  isPacked: boolean;
  /** Got on the trip, so it is only on the list for going home. */
  isGot: boolean;
  /** The bag she said it goes in, where the trip has no such bag. */
  noBag?: string;
  /** What kind of thing it is, where its name doesn't say so to the app. */
  group?: PackingCategory;
};

/** What a look is for: a plan, one that was only just told, or part of a day. */
export type LookFor =
  | { plan: Activity }
  | { told: PlanToAdd }
  | { day: string; place: number };

/** Pieces that go on, and what comes off for them. */
export type Dressing = {
  do: "wear";
  /** The look that changes, and which of its choices. Null for a new one. */
  look: { id: string; name: string; choice: number | null } | null;
  /** Null only for a look that is there and is for nothing yet. */
  for: LookFor | null;
  who: string | null;
  on: PackingItem[];
  /** Pieces that are not on the packing list yet, and go on it. */
  made: string[];
  off: PackingItem[];
};

/** Whether both are the one new plan, whatever was picked for it since. */
export const isSamePlan = (one: PlanToAdd, other: PlanToAdd) =>
  one.line === other.line && one.near === other.near;

type Dressed = Pick<Dressing, "for" | "who"> & { look: { id: string } | null };

/** Whether both dress the same person for the same thing. */
export function isSameLook(one: Dressed, other: Dressed): boolean {
  if (one.look || other.look) return one.look?.id === other.look?.id;
  const [a, b] = [one.for, other.for];
  if (one.who !== other.who || !a || !b) return false;
  if ("plan" in a) return "plan" in b && a.plan.id === b.plan.id;
  if ("told" in a) return "told" in b && isSamePlan(a.told, b.told);
  return "day" in b && a.day === b.day && a.place === b.place;
}

/** One thing she said. More than one step in it is a question to her. */
export type Heard = { said: string; may: Step[] };

/** What nothing is done about, and why if there is more to say. */
export type Unread = {
  said: string;
  why: string | null;
  /** It is so already: "on your list already". Nothing is left to do. */
  isSo?: boolean;
  /** It was asked. With `isSo`, `why` is the answer. */
  isQuestion?: boolean;
  /** The outfit it is about, whose lock has to be opened first. */
  locked?: string;
};

export type Told = { heard: Heard[]; rest: Unread[] };
