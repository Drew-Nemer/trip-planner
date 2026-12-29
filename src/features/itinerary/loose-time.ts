/**
 * A part of the day as a time, for a plan that is meant for "the afternoon"
 * and has no hour yet. It gives the plan its place in the day's order without
 * making up a clock time: the minutes here are only for sorting and are never
 * shown.
 *
 * Adapted from trip-planner-public (github.com/sherifrezkalla/trip-planner-public,
 * MIT, Copyright (c) 2026 Trip Planner contributors): the five parts and one
 * start for each, from `BLOCKS` in `lib/schema.ts` and `BLOCK_START_MINUTES` in
 * `lib/opening-hours.ts`, set to earlier hours. See THIRD_PARTY_NOTICES.md.
 * Reading a part from what was typed is Tripkit's own.
 */

/**
 * `at` is where a loose plan sits among the timed ones; `until` is where the
 * part ends for a plan that does have an hour.
 */
export const LOOSE_TIMES = [
  { key: "morning", label: "Morning", at: 9 * 60, until: 11.5 * 60 },
  { key: "lunch", label: "Lunch", at: 12.5 * 60, until: 14 * 60 },
  { key: "afternoon", label: "Afternoon", at: 15 * 60, until: 17.5 * 60 },
  { key: "dinner", label: "Dinner", at: 18.5 * 60, until: 20 * 60 },
  // The evening runs on past midnight.
  { key: "evening", label: "Evening", at: 20.5 * 60, until: 28 * 60 },
] as const;

export type LooseTime = (typeof LOOSE_TIMES)[number]["key"];

/** Before this, a late plan still belongs to the night before it. */
const DAY_STARTS = 4 * 60;

export function looseTimeLabel(key: LooseTime): string {
  return LOOSE_TIMES.find((part) => part.key === key)?.label ?? "";
}

function minutesOf(clock: string): number {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
}

/** The part of the day a clock time falls in: "13:15" is lunch. */
export function looseTimeAt(clock: string): LooseTime {
  const minutes = minutesOf(clock);
  if (minutes < DAY_STARTS) return "evening";
  return (
    LOOSE_TIMES.find((part) => minutes < part.until)?.key ??
    LOOSE_TIMES[LOOSE_TIMES.length - 1].key
  );
}

type Placed = { start_time: string | null; loose_time: LooseTime | null };

/** Where a plan comes in its day, or null when it says nothing about when. */
export function placeOf(plan: Placed): number | null {
  if (plan.start_time) return minutesOf(plan.start_time);
  return LOOSE_TIMES.find((part) => part.key === plan.loose_time)?.at ?? null;
}

/**
 * A day in order: by the clock, with a loose plan after the timed ones that
 * begin at or before its place. Plans with no time of any kind come last, as
 * they were.
 */
export function inDayOrder<T extends Placed>(plans: T[]): T[] {
  return plans
    .map((plan, index) => ({
      plan,
      index,
      place: placeOf(plan) ?? Number.POSITIVE_INFINITY,
      loose: plan.start_time ? 0 : 1,
    }))
    .sort(
      (a, b) =>
        // Two plans with no time are both at infinity, and ∞ - ∞ is no number.
        (a.place === b.place ? 0 : a.place - b.place) ||
        a.loose - b.loose ||
        a.index - b.index,
    )
    .map(({ plan }) => plan);
}

const PART = "(morning|lunch ?time|afternoon|dinner ?time|evening|night)";
/** "in the afternoon", "this evening", "at night", "around lunchtime". */
const PHRASE = new RegExp(
  `[\\s,(]*\\b(?:(?:some ?time |early |late )?(?:in|during) the|this|at|around|by)\\s+(?:early |late )?${PART}\\b\\)?`,
  "i",
);
/** "Museum, afternoon" and "Museum afternoon": the last word on its own. */
const LAST_WORD = new RegExp(`(?<=\\S)[\\s,(]+${PART}\\)?\\s*$`, "i");
/** A meal says when it is, and stays in the name. */
const MEALS: [LooseTime, RegExp][] = [
  ["morning", /\b(breakfast|brunch)\b/i],
  ["lunch", /\blunch\b/i],
  ["dinner", /\b(dinner|supper)\b/i],
];

function partFrom(word: string): LooseTime {
  const said = word.toLowerCase().replace(/ ?time$/, "");
  return said === "night" ? "evening" : (said as LooseTime);
}

/**
 * Reads the part of the day out of a typed line. "Museum in the afternoon"
 * is the Museum in the afternoon, and "Lunch at the deli" is at lunch with its
 * name left alone. "Night market" and "Afternoon tea" are names, not times.
 * For a line that holds no clock time: an hour always says more.
 */
export function readLooseTime(line: string): {
  title: string;
  part: LooseTime | null;
} {
  const title = line.replace(/\s+/g, " ").trim();
  for (const pattern of [PHRASE, LAST_WORD]) {
    const match = title.match(pattern);
    if (!match) continue;
    const rest = title.replace(match[0], " ").replace(/\s+/g, " ").trim();
    if (rest) return { title: rest, part: partFrom(match[1]) };
  }
  const meal = MEALS.find(([, pattern]) => pattern.test(title));
  return { title, part: meal?.[0] ?? null };
}
