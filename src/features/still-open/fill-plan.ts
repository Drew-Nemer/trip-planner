import type { ReadPlan } from "@/features/confirmations/read";
import type { PlanChange } from "@/features/itinerary/change-plan";
import { filledWords, fillStay } from "@/features/stay/fill";
import type { Activity, Trip } from "@/lib/database.types";
import { addDays, formatDays, formatShortDay } from "@/lib/dates";
import { isGeneral } from "./names";

export type Fill = {
  /** What to save, as one change. */
  change: PlanChange;
  /** What it adds, in words: "the time". */
  added: string[];
  /** Another day the confirmation gives, which is not taken over. */
  otherDay: string | null;
  /** The check-out that goes with it, for a place to stay. */
  otherUntil?: string;
};

const MEAL = /\b(?:breakfast|brunch|lunch|dinner|supper|drinks)\b/i;

/** "Dinner at a cute pub" becomes "Dinner at The Example Grill". */
function nameFrom(title: string, read: string): string | null {
  if (!isGeneral(title) || isGeneral(read)) return null;
  const meal = title.match(MEAL)?.[0];
  return meal && !MEAL.test(read) ? `${meal} at ${read}` : read;
}

/** Whether a plan's day and times are still what someone hopes for. */
export const isGuess = (plan: Pick<Activity, "status" | "confirmation">) =>
  plan.confirmation === null &&
  (plan.status === "planned" || plan.status === "idea");

/**
 * What a confirmation adds to a plan that is there already. The same rule as
 * for a stay (`fillStay`): what someone typed always stands, except the day
 * and the times of a plan that isn't booked yet, because those were a guess.
 */
export function fillPlan(
  plan: Activity,
  read: ReadPlan,
  trip: Pick<Trip, "start_date" | "end_date">,
): Fill {
  if (plan.category === "lodging") {
    const { change, added, nights } = fillStay(plan, read, trip);
    return {
      change,
      added,
      otherDay: nights?.day ?? null,
      otherUntil: nights?.end_day,
    };
  }
  const change: PlanChange = {};
  const added: string[] = [];
  const guess = isGuess(plan);

  const name =
    plan.category === "food" ? nameFrom(plan.title, read.title) : null;
  if (name) {
    change.title = name;
    added.push("the name");
  }

  // As far as `settle` lets a plan reach.
  const isAnother = read.day !== null && read.day !== plan.day;
  const fits =
    read.day !== null &&
    read.day >= addDays(trip.start_date, -1) &&
    read.day <= addDays(trip.end_date, 1);
  const moves = isAnother && fits && guess;
  if (moves && read.day) {
    change.day = read.day;
    added.push("the day");
  }
  // An hour on another day says nothing about this one.
  if (!isAnother || moves) {
    const start = plan.start_time?.slice(0, 5) ?? null;
    const end = plan.end_time?.slice(0, 5) ?? null;
    const starts =
      read.start_time && (guess || !start) ? read.start_time : start;
    const isNew = starts !== start;
    // With a new start, an end that isn't said moves along by itself.
    const ends =
      read.end_time && starts && read.end_time !== starts && (guess || !end)
        ? read.end_time
        : null;
    if (isNew) change.start_time = starts;
    if (ends && (ends !== end || isNew)) change.end_time = ends;
    if (isNew || (ends && ends !== end)) added.push("the time");
  }

  if (!plan.location && !plan.goes_to && read.location) {
    change.location = read.location;
    added.push("the address");
  }
  const fill = (
    field: "confirmation" | "entry" | "phone" | "url" | "notes",
    words: string,
  ) => {
    if (plan[field] || !read[field]) return;
    change[field] = read[field];
    added.push(words);
  };
  fill("confirmation", "the booking number");
  fill("entry", "what to show at the door");
  if (change.entry) change.entry_ready = read.entry_ready;
  fill("phone", "the phone number");
  fill("url", "the website");
  if (!plan.cancel_day && read.cancel_day) {
    change.cancel_day = read.cancel_day;
    if (read.cancel_time) change.cancel_time = read.cancel_time;
    added.push("until when it’s free to cancel");
  }
  fill("notes", "a note");
  // Whoever has a confirmation has booked it, with a number or without.
  if (guess) change.status = "booked";
  return { change, added, otherDay: isAnother && !moves ? read.day : null };
}

/** "Filled in the time and the booking number", and what to look at. */
export function saysOf({ change, added, otherDay, otherUntil }: Fill): string {
  const words = filledWords({ change, added, nights: null });
  if (!otherDay) return `${words}.`;
  return otherUntil
    ? `${words}. The booking says ${formatDays(otherDay, otherUntil)}, so check the days.`
    : `${words}. The booking says ${formatShortDay(otherDay)}, so check the day.`;
}
