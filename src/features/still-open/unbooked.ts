import type { Found } from "@/features/confirmations/again";
import type { ReadPlan } from "@/features/confirmations/read";
import { planKind } from "@/features/itinerary/kinds";
import { toMinutes } from "@/features/itinerary/slots";
import { isAboutStay } from "@/features/stay/fill";
import type { Activity } from "@/lib/database.types";
import { isGuess } from "./fill-plan";
import { isGeneral, shareAWord } from "./names";

/** As much of a plan as it takes to tell whether a booking is for it. */
export type There = Pick<
  Activity,
  | "id"
  | "title"
  | "category"
  | "status"
  | "confirmation"
  | "day"
  | "end_day"
  | "start_time"
  | "end_time"
  | "place_at"
  | "on_shelf"
  | "location"
  | "phone"
  | "url"
  | "notes"
  | "cancel_day"
  | "cancel_time"
>;

/** Typed as the time it leaves, and it was the one it gets in, or a guess. */
const NEAR = 3 * 60;

/** Minutes between two plans on one day, or 0 when one has no time yet. */
function apartBy(plan: There, read: ReadPlan): number {
  const at = [plan.start_time, plan.end_time].filter((time) => time !== null);
  const other = [read.start_time, read.end_time].filter(
    (time) => time !== null,
  );
  const typed = at.length > 0 ? at.map(toMinutes) : [plan.place_at];
  const gaps = typed.flatMap((one) =>
    one === null ? [] : other.map((time) => Math.abs(one - toMinutes(time))),
  );
  return gaps.length > 0 ? Math.min(...gaps) : 0;
}

function isFor(plan: There, read: ReadPlan): boolean {
  if (plan.category === "lodging") return isAboutStay(plan, read);
  if (plan.category !== read.category || plan.day !== read.day) return false;
  if (plan.category === "travel") {
    return (
      planKind(plan).label === planKind(read).label &&
      apartBy(plan, read) <= NEAR
    );
  }
  if (shareAWord(plan.title, read.title)) return true;
  return (
    plan.category === "food" &&
    isGeneral(plan.title) &&
    apartBy(plan, read) <= NEAR
  );
}

/** Not over or skipped, and nobody has put a number on it. */
export const isWaiting = ({ status, confirmation, on_shelf }: There) =>
  confirmation === null &&
  !on_shelf &&
  status !== "done" &&
  status !== "skipped";

/**
 * The plan that a confirmation is for, when it is on the trip already without
 * its number: "Coach to the mountains" for the bus ticket of that day. Without
 * this a booking read from a paste or an email would stand beside it a second
 * time. When in doubt there is none, because a plan can be taken out with one
 * tap, and one that was overwritten is hard to see.
 */
export function unbookedFor<Plan extends There>(
  plans: Plan[],
  read: ReadPlan,
  /** The plan it was looked for from. */
  wanted: string | null = null,
): Plan | null {
  const fitting = plans.filter((plan) => isWaiting(plan) && isFor(plan, read));
  const its = fitting.find(({ id }) => id === wanted);
  if (its) return its;
  const [first, second] = fitting.toSorted(
    (a, b) => apartBy(a, read) - apartBy(b, read),
  );
  // Two that fit just as well are for a person to tell apart.
  const isClear = !second || apartBy(first, read) < apartBy(second, read);
  return first && isClear ? first : null;
}

const MEALS: [name: RegExp, from: number, until: number][] = [
  [/\b(?:breakfast|brunch)\b/i, 0, 11 * 60],
  [/\b(?:brunch|lunch)\b/i, 11 * 60, 16 * 60],
  [/\b(?:dinner|supper)\b/i, 16 * 60, 24 * 60],
];

const NO_MEAL = /\b(?:drinks?|cocktails?|nightcap|coffee|tea)\b/i;

/** Which meals it can be, by its name or else by its hour. */
function mealsOf(title: string, at: number | null) {
  const named = MEALS.filter(([name]) => name.test(title));
  if (named.length > 0 || at === null || NO_MEAL.test(title)) return named;
  return MEALS.filter(([, from, until]) => from <= at && at < until);
}
const startOf = ({ start_time }: Pick<There, "start_time">) =>
  start_time === null ? null : toMinutes(start_time);

/**
 * The one meal of that day without a table, when this is a table somewhere
 * else, or at quite another hour. Only a person knows whether it is that
 * dinner or a second one, so this is for a question and never for a save.
 */
export function maybeFor<Plan extends There>(
  plans: Plan[],
  read: ReadPlan,
): Plan | null {
  if (read.category !== "food" || unbookedFor(plans, read)) return null;
  const meals = mealsOf(read.title, startOf(read));
  const [only, second] = plans.filter(
    (plan) =>
      plan.category === "food" &&
      plan.day === read.day &&
      !plan.on_shelf &&
      isGuess(plan) &&
      mealsOf(plan.title, startOf(plan) ?? plan.place_at).some((meal) =>
        meals.includes(meal),
      ),
  );
  return only && !second ? only : null;
}

/** The booking, with the plan it goes onto, or the one to ask about. */
export function withItsPlan(
  plans: There[],
  read: ReadPlan,
  wanted: string | null = null,
): Found {
  const fills = unbookedFor(plans, read, wanted)?.title;
  const maybe = maybeFor(plans, read);
  return {
    ...read,
    fills,
    maybe: maybe ? { id: maybe.id, title: maybe.title } : undefined,
  };
}
