import type { Draft, Picks } from "@/features/add-plan/draft";
import type { PlanChange } from "@/features/itinerary/change-plan";
import type { Activity, Bag, PackingItem } from "@/lib/database.types";
import type { Reached } from "./meant";

export type BagNamed = Pick<Bag, "id" | "name">;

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
  | { do: "tick"; items: PackingItem[]; isPacked: boolean; bag?: BagNamed }
  | { do: "place"; items: PackingItem[]; bag: BagNamed }
  /** Not coming along. */
  | { do: "leave"; items: PackingItem[] }
  | { do: "todo"; title: string; due: string | null }
  /** Checked in, checked out, or there. */
  | { do: "reach"; plan: Activity; step: Reached; day: string };

/** A new plan: her line, what was picked for it, and how it reads so far. */
export type PlanToAdd = {
  do: "plan";
  line: string;
  near: string;
  picks: Picks;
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
};

/** One thing she said. More than one step in it is a question to her. */
export type Heard = { said: string; may: Step[] };

/** What nothing is done about, and why if there is more to say. */
export type Unread = {
  said: string;
  why: string | null;
  /** It is so already: "on your list already". Nothing is left to do. */
  isSo?: boolean;
};

export type Told = { heard: Heard[]; rest: Unread[] };
