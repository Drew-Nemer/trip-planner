/** What every answer is made with: the plans a name means, and short lists. */
import { toMinutes } from "@/features/itinerary/slots";
import type { Activity } from "@/lib/database.types";
import { plansMeant } from "./called";
import type { Facts } from "./facts";

const MOST_LINES = 5;

export const lines = (parts: (string | null)[]) =>
  parts.filter(Boolean).join("\n");

/** A line for each, and how many more there are when that is too many. */
export function inLines<T>(all: T[], say: (one: T) => string): string {
  // "And 1 more" would take the line that names it.
  const fit = all.length <= MOST_LINES + 1 ? all.length : MOST_LINES;
  const more = all.length - fit;
  return lines([
    ...all.slice(0, fit).map(say),
    more > 0 ? `And ${more} more.` : null,
  ]);
}

export const isOn = ({ status }: Activity) => status !== "skipped";
export const isStay = ({ category }: Activity) => category === "lodging";

export const isAhead = (
  { day, start_time }: Pick<Activity, "day" | "start_time">,
  { now }: Facts,
) =>
  day > now.today ||
  (day === now.today &&
    start_time !== null &&
    toMinutes(start_time) >= now.minutes);

const withoutThe = (what: string) => what.replace(/^(?:the|my|our) /i, "");

/**
 * The plans a name means, those still to come first, or in words that there
 * is none.
 */
export function plansIn(what: string, facts: Facts): Activity[] | string {
  const { plans, around } = facts;
  const on = plans.filter(isOn);
  const [, way] = what.match(/^check(?:ing)?[- ]?(in|out)\b/i) ?? [];
  const found = way
    ? on.filter(isStay)
    : plansMeant(withoutThe(what), on, around);
  const [next, gone] = [true, false].map((is) =>
    found.filter((plan) => isAhead(plan, facts) === is),
  );
  return found.length > 0
    ? [...next, ...gone]
    : `Nothing on your plan is called “${withoutThe(what)}”.`;
}
