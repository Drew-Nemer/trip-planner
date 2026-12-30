import type { Activity, Outfit, TimeOfDay } from "@/lib/database.types";
import { formatShortDay, formatTime, formatWeekday } from "@/lib/dates";

/** Times of day an outfit can be for, in the order a day runs. */
export const TIMES_OF_DAY: Record<TimeOfDay, string> = {
  travel: "Travel",
  morning: "Morning",
  daytime: "Daytime",
  afternoon: "Afternoon",
  evening: "Evening",
};

export const TIME_OF_DAY_VALUES = Object.keys(TIMES_OF_DAY) as TimeOfDay[];

/** "Sat, Jan 2 · Evening", or whichever half is known. */
export function whenLabel(
  outfit: Pick<Outfit, "day" | "time_of_day">,
): string | null {
  const parts = [
    outfit.day && formatShortDay(outfit.day),
    outfit.time_of_day && TIMES_OF_DAY[outfit.time_of_day],
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

type Placed = Pick<Activity, "day" | "start_time" | "location">;

/** "Sat 7:30 PM", or "Sat" while it has no time. */
function whenOf(plan: Placed): string {
  const day = formatWeekday(plan.day).slice(0, 3);
  return plan.start_time ? `${day} ${formatTime(plan.start_time)}` : day;
}

/** An address begins with the place's name; the street is on the plan. */
const placeOf = (plan: Placed) => plan.location?.split(",")[0].trim() || null;

/** "Sat 7:30 PM, Harrison’s": when and where a plan is, beside its name. */
export const planLine = (plan: Placed): string =>
  [whenOf(plan), placeOf(plan)].filter(Boolean).join(", ");

/**
 * "Sat 7:30 PM, Harrison’s": the plan a look is for, or else its own day. A
 * look with choices says so instead of the place: "Sat 7:30 PM, 3 choices".
 * A plan without a place goes by its name, unless the look has that already.
 */
export function wornLine(
  outfit: Pick<Outfit, "name" | "day" | "time_of_day" | "choice_count">,
  plans: (Placed & Pick<Activity, "title">)[],
): string | null {
  const plan = plans[0];
  const choices =
    outfit.choice_count > 1 ? `${outfit.choice_count} choices` : null;
  if (!plan) {
    const day = outfit.day && formatWeekday(outfit.day).slice(0, 3);
    return choices
      ? [day, choices].filter(Boolean).join(", ")
      : whenLabel(outfit);
  }
  const title = plan.title === outfit.name ? null : plan.title;
  return [whenOf(plan), choices ?? placeOf(plan) ?? title]
    .filter(Boolean)
    .join(", ");
}

/** Outfits in the order they are worn; ones with no day set come last. */
export function inWearingOrder<T extends Pick<Outfit, "day" | "time_of_day">>(
  outfits: T[],
): T[] {
  const rank = (outfit: T) =>
    `${outfit.day ?? "9999"} ${
      outfit.time_of_day ? TIME_OF_DAY_VALUES.indexOf(outfit.time_of_day) : 9
    }`;
  return [...outfits].sort((a, b) => rank(a).localeCompare(rank(b)));
}
