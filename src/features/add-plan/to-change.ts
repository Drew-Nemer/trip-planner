import { type ItineraryDay, stayInSentence } from "@/features/itinerary/days";
import { LOOSE_TIMES, partOfDay } from "@/features/itinerary/loose-time";
import { isStay, toMinutes } from "@/features/itinerary/slots";
import type { Activity } from "@/lib/database.types";
import type { When } from "./draft";
import { whenWords } from "./words";

/** The plans there are to change, in the order the days have them. */
export const plansIn = (days: ItineraryDay[]): Activity[] =>
  days.flatMap(({ activities }) =>
    activities.filter(
      ({ status, on_shelf }) => status !== "skipped" && !on_shelf,
    ),
  );

/**
 * Those plans by day. On the way only what isn't behind them yet, as long as
 * there is any: nobody changes yesterday's dinner.
 */
export function daysToChange(
  plans: Activity[],
  today: string,
): { day: string; plans: Activity[] }[] {
  const ahead = plans.filter(({ day, end_day }) => (end_day ?? day) >= today);
  const shown = ahead.length > 0 ? ahead : plans;
  return [...new Set(shown.map(({ day }) => day))].map((day) => ({
    day,
    plans: shown.filter((plan) => plan.day === day),
  }));
}

/** What a plan is called on its day: a stay is where they check in. */
export const nameOnDay = (plan: Activity) =>
  isStay(plan) ? `Check in, ${stayInSentence(plan.title)}` : plan.title;

/** When a plan is, as it can be picked: an hour, a part of the day, or null. */
export function whenOfPlan(
  plan: Pick<Activity, "start_time" | "place_at">,
): When | null {
  if (plan.start_time) return { at: toMinutes(plan.start_time) };
  const part = LOOSE_TIMES.find(({ label }) => label === partOfDay(plan));
  return part ? { part: part.key } : null;
}

/** "9:15 AM", "Evening", or null for a plan with no time at all. */
export function timeOfPlan(plan: Activity): string | null {
  const when = whenOfPlan(plan);
  return when && whenWords(when);
}
