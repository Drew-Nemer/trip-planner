import { planKind } from "@/features/itinerary/kinds";
import type { Activity } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
import {
  DAY_PARTS,
  type DayPart,
  minutesOf,
  partOf,
  placeBetween,
} from "../place";
import type { Stand } from "./shelves";

/** One day fills the wardrobe: a shelf each for morning, afternoon, evening. */
export type PartShelf = {
  part: DayPart;
  label: string;
  /** "Get up 7:15 AM", "Bed at 11 PM", or nothing worth saying. */
  line: string | null;
  stands: Stand[];
};

/** The first plan of the day of one kind, such as getting up. */
const timeOf = (kind: string, plans: Activity[]) =>
  plans.find((plan) => plan.start_time && planKind(plan).label === kind)
    ?.start_time;

export function partShelves(stands: Stand[], plans: Activity[]): PartShelf[] {
  const up = timeOf("Wake up", plans);
  const bed = timeOf("Sleep", plans);
  const lines: Record<DayPart, string | null> = {
    morning: up ? `Get up ${formatTime(up)}` : null,
    afternoon: null,
    evening: bed ? `Bed at ${formatTime(bed)}` : null,
  };
  return DAY_PARTS.map(({ key, label }) => ({
    part: key,
    label,
    line: lines[key],
    stands: stands.filter(({ place }) => partOf(place) === key),
  }));
}

/**
 * What a look stands between, for one that has no plan to say when:
 * "After Ski, before Dinner".
 */
export function standsBetween(stand: Stand, all: Stand[]): string | null {
  const at = all.indexOf(stand);
  const before = all[at - 1]?.name;
  const after = all[at + 1]?.name;
  if (before && after) return `After ${before}, before ${after}`;
  if (before) return `After ${before}`;
  return after ? `Before ${after}` : null;
}

/** A day of looks starts at four and ends in the small hours. */
const START = DAY_PARTS[0].from;
const END = DAY_PARTS[2].until;

/** The step earlier or later in its day, or null at that end of it. */
export function stepOver(
  stand: Stand,
  all: Stand[],
  way: "earlier" | "later",
): { place: number; past: string } | null {
  const by = way === "earlier" ? -1 : 1;
  const at = all.indexOf(stand);
  const next = all[at + by];
  if (!next) return null;
  const beyond = all[at + 2 * by]?.place ?? (by < 0 ? START : END);
  // Two at the same time leave no room between them; a minute is enough.
  const place =
    beyond === next.place ? next.place + by : placeBetween(next.place, beyond);
  return { place, past: next.name };
}

/** "7:30 PM" for a look with a plan, null when the plan has no time. */
export function timeOfStand({ plan }: Stand): string | null {
  return plan?.start_time ? formatTime(plan.start_time) : null;
}

/** Whether a plan is anything to choose a look for. */
export function canWearFor(plan: Activity): boolean {
  return plan.status !== "skipped" && planKind(plan).outfit !== "never";
}

/** Minutes after midnight that a plan starts, for sorting looks beside it. */
export const startOf = (plan: Activity) =>
  plan.start_time ? minutesOf(plan.start_time) : null;
