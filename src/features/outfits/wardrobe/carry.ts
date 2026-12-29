import { formatWeekday } from "@/lib/dates";
import { DAY_PARTS, placeBetween, placeInDay } from "../place";
import { standId } from "./hrefs";
import type { PartShelf } from "./one-day";
import type { Shelf, Stand } from "./shelves";

/**
 * Carrying a look from one shelf to another: which shelves and hangers take
 * it, where it comes on them, and what is said about it afterwards.
 */

/** A look that can be picked up, and what Undo needs to put it back. */
export type Carry = {
  look: string;
  /** Which shelves take it, as `DragArea` compares it. */
  kind: string;
  /** The plans of this shelf's day it is worn to. */
  plans: string[];
  /** Its own place, for when it is worn to no plan. */
  own: Spot;
};

/** A day, or none, and the place in it: see `place.ts`. */
export type Spot = { day: string | null; place: number | null };

export type CarryStand = {
  /** What it goes by while it is carried. */
  id: string;
  name: string;
  place: number;
  /** Null for an empty hanger. */
  carry: Carry | null;
  plan: string | null;
};

export type CarryShelf = {
  id: string;
  day: string | null;
  /** "Saturday", or "the evening" where one day fills the wardrobe. */
  label: string;
  from: number;
  until: number;
  /** The kinds of look that can be put anywhere on it. */
  takes: string[];
  stands: CarryStand[];
};

/** Worn to no plan, so it goes on every shelf. */
const LOOSE = "loose";
/** Worn to plans on several days: it only goes from one plan to another. */
const SEVERAL = "several";
const wornOn = (day: string) => `worn ${day}`;

const START = DAY_PARTS[0].from;
const END = DAY_PARTS[2].until;

export const carryId = ({ outfit, plan }: Stand) =>
  `${outfit?.id ?? ""} ${plan?.id ?? ""}`;

function carryOf({ outfit, plan }: Stand): Carry | null {
  if (!outfit) return null;
  const plans = outfit.plans.filter(({ status }) => status !== "skipped");
  const days = new Set(plans.map(({ day }) => day));
  return {
    look: outfit.id,
    kind:
      days.size === 0 || !plan
        ? LOOSE
        : days.size === 1
          ? wornOn(plan.day)
          : SEVERAL,
    plans: plans.filter(({ day }) => day === plan?.day).map(({ id }) => id),
    own: {
      day: outfit.day,
      place: outfit.day === null ? null : placeInDay(outfit),
    },
  };
}

export const kindOf = (stand: Stand) => carryOf(stand)?.kind;

const standing = (stands: Stand[]): CarryStand[] =>
  stands.map((stand) => ({
    id: stand.outfit ? carryId(stand) : standId({ plan: stand.plan?.id }),
    name: stand.name,
    place: stand.place,
    carry: carryOf(stand),
    plan: stand.plan?.id ?? null,
  }));

export const shelfId = (of: string | null) => `shelf-${of ?? "none"}`;

/**
 * Every day at once. A look worn to a plan has its place from the plan's
 * time, so on its own day it can only go to another plan.
 */
export function carryDays(shelves: Shelf[]): CarryShelf[] {
  const days = shelves.flatMap(({ day }) => day ?? []);
  return shelves.map(({ day, stands }) => ({
    id: shelfId(day),
    day,
    label: day ? formatWeekday(day) : "Any day",
    from: START,
    until: END,
    takes: [LOOSE, ...days.filter((other) => other !== day).map(wornOn)],
    stands: standing(stands),
  }));
}

/** One day: a shelf each for morning, afternoon and evening. */
export function carryParts(day: string, parts: PartShelf[]): CarryShelf[] {
  return parts.map(({ part, label, stands }, at) => ({
    id: shelfId(part),
    day,
    label: `the ${label.toLowerCase()}`,
    from: DAY_PARTS[at].from,
    until: DAY_PARTS[at].until,
    takes: [LOOSE],
    stands: standing(stands),
  }));
}

/** The place between two on a shelf, at either end of it, or on an empty one. */
export function placeAmong(
  { from, until }: Pick<CarryShelf, "from" | "until">,
  before?: number,
  after?: number,
): number {
  // What comes first may be on before the day begins, and the last after it.
  const early = after !== undefined && after <= from ? after - 60 : from;
  const late = before !== undefined && before >= until ? before + 60 : until;
  const low = before ?? Math.max(early, 0);
  const high = after ?? late;
  // Two at the same time leave no room between them; a minute is enough.
  return high > low ? placeBetween(low, high) : low + 1;
}

/**
 * What changes on the hanger of another plan. It leaves the plans it was worn
 * to, unless it stands for several on that same day: then it is worn to this
 * one as well.
 */
export function ontoPlan({ plans }: Carry, plan: string, isSameDay: boolean) {
  const stays = isSameDay && plans.length > 1;
  return { on: [plan], off: stays ? [] : plans, own: null };
}

/** "Now worn on Saturday", or on its own day what it stands beside now. */
export function movedWords(
  isSameDay: boolean,
  shelf: Pick<CarryShelf, "day" | "label">,
  before?: string,
  after?: string,
): string {
  if (!isSameDay) {
    return shelf.day ? `Now worn on ${shelf.label}` : "Now worn any day";
  }
  if (after) return `Now before ${after}`;
  return before ? `Now after ${before}` : `Now worn in ${shelf.label}`;
}
