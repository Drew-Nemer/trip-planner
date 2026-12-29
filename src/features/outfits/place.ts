import type { Activity, Outfit, TimeOfDay } from "@/lib/database.types";

/**
 * Where an outfit comes in its day. One with a plan goes by the plan's time
 * and moves with it. One without keeps a place of its own between waking up
 * and the end of the day, counted in minutes after midnight. That number is
 * only for the order and is never shown as a time.
 */

/** The parts a day is shown in, and where each begins. */
export const DAY_PARTS = [
  { key: "morning", label: "Morning", from: 4 * 60, until: 12 * 60 },
  { key: "afternoon", label: "Afternoon", from: 12 * 60, until: 17 * 60 },
  // The evening runs on past midnight.
  { key: "evening", label: "Evening", from: 17 * 60, until: 28 * 60 },
] as const;

export type DayPart = (typeof DAY_PARTS)[number]["key"];

/** Where the older "time of day" words put an outfit. */
const TIME_OF_DAY_PLACES: Record<TimeOfDay, number> = {
  travel: 8 * 60,
  morning: 9 * 60,
  daytime: 12 * 60,
  afternoon: 14.5 * 60,
  evening: 19 * 60,
};

/** With nothing to go by, the middle of the day. */
const SOME_TIME = 13 * 60;

export function minutesOf(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

type Placed = Pick<Outfit, "day_place" | "time_of_day">;

/** An outfit's place on one day, given the plan it is worn for then, if any. */
export function placeInDay(
  outfit: Placed,
  plan?:
    | (Pick<Activity, "start_time"> & Partial<Pick<Activity, "place_at">>)
    | null,
): number {
  if (plan?.start_time) return minutesOf(plan.start_time);
  // Without a time it stands where it was put among the day's other plans.
  if (plan?.place_at != null) return plan.place_at;
  if (outfit.day_place !== null) return outfit.day_place;
  if (outfit.time_of_day) return TIME_OF_DAY_PLACES[outfit.time_of_day];
  return SOME_TIME;
}

/** The part of the day a place falls in. */
export function partOf(place: number): DayPart {
  return (
    DAY_PARTS.findLast(({ from }) => place >= from)?.key ?? DAY_PARTS[0].key
  );
}

/**
 * A place between two others, or after the last thing in a part of the day.
 * Halfway leaves room on both sides for whatever is put there next.
 */
export function placeBetween(before: number, after: number): number {
  return (before + after) / 2;
}

/** The place at the end of a part of the day that already holds some looks. */
export function placeAtEnd(part: DayPart, places: number[]): number {
  const { from, until } = DAY_PARTS.find(({ key }) => key === part) as {
    from: number;
    until: number;
  };
  const inside = places.filter((place) => place >= from && place < until);
  return placeBetween(inside.length > 0 ? Math.max(...inside) : from, until);
}
