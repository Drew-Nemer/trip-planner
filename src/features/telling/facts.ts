/** What there is to go by, and what holding her words against it gives. */
import type { Around } from "@/features/add-plan/day-in-line";
import type { PackBag } from "@/features/add-plan/use-pack-way";
import type { OutfitView } from "@/features/outfits/queries";
import type { Activity, PackingItem, Person, Trip } from "@/lib/database.types";
import type { Meaning } from "./meant";
import type { Heard, PlanToAdd, Step, Unread } from "./steps";

/** All that is known of the trip when she says something. */
export type Facts = {
  trip: Pick<Trip, "start_date" | "end_date">;
  /** The date and the minutes of the day, where they are. */
  now: { today: string; minutes: number };
  around: Around;
  plans: Activity[];
  /** The one plan she picked first, so nothing she says has to name it. */
  about?: Activity;
  /** What is on the list for this way, and what is not coming after all. */
  things: PackingItem[];
  gone: PackingItem[];
  /** Everyone's looks, with what is on. */
  looks: OutfitView[];
  people: Pick<Person, "id" | "name">[];
  bags: PackBag[];
  /** Whoever is being packed for, or nobody in particular. */
  who: string | null;
  /** Whoever has this phone, where that was said. */
  me: string | null;
  home: string | null;
  /** On the trip, what is got is a souvenir. Before it, one more to pack. */
  isUnderWay: boolean;
  /** What was said before it, in the same breath. */
  soFar?: {
    /** New ones, which are not saved yet. */
    told: PlanToAdd[];
    /** The one they spoke of last. */
    plan: Activity | PlanToAdd | null;
    /** All else that was said with it, before it and after it. */
    beside?: Beside[];
    /** "Everything" or "the rest" was told too. */
    hasAll?: boolean;
  };
};

/** Something else in the same breath, and whether it was understood. */
export type Beside = { words: string; isRead: boolean };

/** Either what is to be done, a row for each, or why there is nothing. */
export type Worked =
  | {
      rows: Heard[];
      /** They stand for the row before: "dinner at 7. Make that 8." */
      isInstead?: true;
      /** They stand for a plan told further back: "check out at 11". */
      insteadOf?: PlanToAdd;
    }
  | (Omit<Unread, "said"> & {
      /** The plan it is about, which more may be said of. */
      about?: Activity;
    });

/** One kind of meaning: `Of<"pack">`. */
export type Of<Do extends Meaning["do"]> = Extract<Meaning, { do: Do }>;

/** Finds out what one kind of meaning comes to on this trip. */
export type Way<Do extends Meaning["do"]> = (
  meaning: Of<Do>,
  said: string,
  facts: Facts,
  /** What was made of the thing she said before it, for "it" and "them". */
  before: Heard[],
) => Worked;

/** More than this to choose from is no help. */
export const MOST = 4;
export const IT = /^(?:it|that|this|them|those|these|that one|this one)$/i;

export const capital = (text: string) =>
  text ? text[0].toUpperCase() + text.slice(1) : text;

export const why = (words: string): Worked => ({ why: words });
/** It is so already, so there is nothing to do about it. */
export const soAlready = (words: string, about?: Activity): Worked => ({
  why: words,
  isSo: true,
  ...(about && { about }),
});
/** One row, with every step it may mean. */
export const row = (said: string, ...may: Step[]): Worked => ({
  rows: [{ said, may }],
});
