/**
 * What is asked before a plan is saved: which day, and when on it, and for a
 * place to stay until when and whether it is booked. Only what
 * her words leave open, one thing at a time, and "Not sure yet" is always an
 * answer. A plan that lands on the wrong day without a word is worse than one
 * more tap.
 */
import { looseTimeStart, readByAMeal } from "@/features/itinerary/loose-time";
import type { Draft, When } from "./draft";
import type { StaySide } from "./of-stay";

/** The plan that was added right before, and where it stands in its day. */
export type Before = { day: string; at: number | null };

export type Question =
  /** `days` in the order they are offered. */
  | { asks: "day"; days: string[]; isStay?: boolean }
  | { asks: "time"; day: string }
  /** Which day they leave, out of those it can be. */
  | { asks: "until"; days: string[] }
  | { asks: "booked"; name: string }
  /** When they check in or out, at a place that is on the trip already. */
  | { asks: "hour"; side: StaySide };

/** An hour or two back is another plan of that day: drinks before dinner. */
const FAR_BACK = 180;
const WAKING = /\b(?:wak(?:e|ing)|get(?:ting)?) up\b|\bsunrise\b/i;

/** Where a plan stands in its day, in minutes, or null at any time. */
export function standsAt(when: When | null): number | null {
  if (when === null) return null;
  if ("at" in when) return when.at;
  if ("part" in when) return looseTimeStart(when.part);
  return readByAMeal(`Plan ${when.by.says}`)?.otherwise ?? null;
}

/**
 * The day after, when a plan that names no day would stand long before the one
 * told right before it: "Breakfast at 9" after "Dinner at 7". She has most
 * likely moved on to the next day, and nobody but her knows.
 */
export function maybeNextDay(
  { title, note, day, when, isDayOpen }: Draft,
  before: Before | null,
  days: string[],
): string | null {
  if (!isDayOpen || !before || day !== before.day) return null;
  const next = days[days.indexOf(before.day) + 1];
  if (!next) return null;
  const at = standsAt(when);
  if (at === null) return WAKING.test(`${title} ${note ?? ""}`) ? next : null;
  const isBack = before.at !== null && at <= before.at - FAR_BACK;
  return isBack ? next : null;
}

/** Checking in needs no hour, and a maybe no time. */
export const needsTime = ({ day, when, category, status }: Draft) =>
  day !== null && when === null && category !== "lodging" && status !== "idea";

/** The one thing to ask now, or null when it can be saved. */
export function askFirst(
  draft: Draft,
  {
    days,
    before,
    isDaySure,
    isTimeOpen,
  }: {
    days: string[];
    before: Before | null;
    /** The day was tapped, or told for the plan before. */
    isDaySure: boolean;
    /** Nobody said yet that it can be at any time. */
    isTimeOpen: boolean;
  },
): Question | null {
  const { day, isDayOpen, category } = draft;
  if (day === null) return null;
  if (isDayOpen && !isDaySure && days.length > 1) {
    return { asks: "day", days, isStay: category === "lodging" };
  }
  const next = maybeNextDay(draft, before, days);
  if (next) return { asks: "day", days: [next, day] };
  if (isTimeOpen && needsTime(draft)) return { asks: "time", day };
  return openStay(draft, days);
}

/** What to ask of a place to stay: when they leave, then if it is booked. */
export function openStay(
  { open: [first], day, title }: Draft,
  days: string[],
): Question | null {
  if (!first || day === null) return null;
  return first === "until"
    ? { asks: "until", days: days.filter((one) => one > day) }
    : { asks: "booked", name: title };
}
