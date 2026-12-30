/**
 * A part of the day as a time, for a plan that is meant for "the afternoon"
 * and has no hour yet. It gives the plan its place in the day's order without
 * making up a clock time: the minutes here go in the plan's `place_at`, which
 * only sorts and is never shown.
 *
 * Adapted from trip-planner-public (github.com/sherifrezkalla/trip-planner-public,
 * MIT, Copyright (c) 2026 Trip Planner contributors): the five parts and one
 * start for each, from `BLOCKS` in `lib/schema.ts` and `BLOCK_START_MINUTES` in
 * `lib/opening-hours.ts`, set to earlier hours. See THIRD_PARTY_NOTICES.md.
 * Reading a part from what was typed is Tripkit's own.
 */
import type { Activity } from "@/lib/database.types";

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
const AFTERNOON_ENDS = 17.5 * 60;

export function looseTimeLabel(key: LooseTime): string {
  return LOOSE_TIMES.find((part) => part.key === key)?.label ?? "";
}

/**
 * "Afternoon" for a plan with no time that stands there, or null. A meal is
 * only named where one was picked: a bookshop dropped in before dinner is in
 * the evening, not at dinner.
 */
export function partOfDay(
  plan: Pick<Activity, "start_time" | "place_at">,
): string | null {
  const { start_time, place_at } = plan;
  if (start_time || place_at === null) return null;
  const picked = LOOSE_TIMES.find(({ at }) => at === place_at);
  if (picked) return picked.label;
  if (place_at < DAY_STARTS) return looseTimeLabel("evening");
  if (place_at < looseTimeStart("lunch")) return looseTimeLabel("morning");
  const day = place_at < AFTERNOON_ENDS ? "afternoon" : "evening";
  return looseTimeLabel(day);
}

/** One put between two others takes about this long. */
const A_WHILE = 60;

/**
 * When a plan is over that has only an end, in minutes after midnight: a coach
 * in the morning that gets in at 2:40. Null for any other. An end before the
 * plan's place in the day is after midnight.
 */
export function endAlone({
  start_time,
  end_time,
  place_at,
}: Pick<Activity, "start_time" | "end_time" | "place_at">): number | null {
  if (start_time || !end_time || place_at === null) return null;
  const [hours, minutes] = end_time.split(":").map(Number);
  const end = hours * 60 + minutes;
  return end >= place_at ? end : 24 * 60;
}

/**
 * About when a plan with no time is over, in minutes after midnight: when it
 * says it ends, or else with the part of the day it is for. Null for one that
 * has no place in the day.
 */
export function looseEnd(
  plan: Pick<Activity, "start_time" | "end_time" | "place_at">,
): number | null {
  const { start_time, place_at } = plan;
  if (start_time || place_at === null) return null;
  const end = endAlone(plan);
  if (end !== null) return end;
  return (
    LOOSE_TIMES.find(({ at }) => at === place_at)?.until ?? place_at + A_WHILE
  );
}

/** Where a plan for a part of the day stands, for its `place_at`. */
export function looseTimeStart(key: LooseTime): number {
  return LOOSE_TIMES.find((part) => part.key === key)?.at ?? DAY_STARTS;
}

/** "after lunch", "before dinner": a meal says when, and its plan where. */
const BY_A_MEAL =
  /[\s,(]*\b(?:right |just )?(before|after) (breakfast|lunch|dinner)\b\)?/i;

export type ByAMeal = {
  title: string;
  /** What was said: "after lunch". */
  says: string;
  side: "before" | "after";
  /** Finds the plan it is said of, by its name. */
  meal: RegExp;
  /** Where it stands on a day that has no such plan. */
  otherwise: number;
};

/** Reads "Skating after lunch" as skating, to put right after that lunch. */
export function readByAMeal(line: string): ByAMeal | null {
  const match = line.match(BY_A_MEAL);
  if (!match) return null;
  const title = line.replace(match[0], " ").replace(/\s+/g, " ").trim();
  if (!title) return null;
  const side = match[1].toLowerCase() as ByAMeal["side"];
  const meal = match[2].toLowerCase();
  // Breakfast has no part of its own: it is the start of the morning.
  const part = LOOSE_TIMES.find(({ key }) => key === meal);
  const [starts, ends] = part ? [part.at, part.until] : [9 * 60, 10 * 60];
  return {
    title,
    says: `${side} ${meal}`,
    side,
    meal: MEALS.find(([key]) => key === (part?.key ?? "morning"))?.[1] ?? /$^/,
    otherwise: side === "after" ? ends : starts - 30,
  };
}

const PART = "(morning|lunch ?time|afternoon|dinner ?time|evening|night)";
/** "in the afternoon", "this evening", "at night", "around lunchtime". */
const PHRASE = new RegExp(
  `[\\s,(]*\\b(?:(?:some ?time |early |late )?(?:in|during|for) the|this|at|around|by)\\s+(?:early |late )?${PART}\\b\\)?`,
  "i",
);
/** "Museum afternoon": the last word on its own, but not that of "1 night". */
const LAST_WORD = new RegExp(
  `(?<=\\S)(?<!\\b(?:1|one))[\\s,(]+${PART}\\)?\\s*$`,
  "i",
);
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

/** Lifts "in the afternoon" or a last word "afternoon" out of a line. */
export function readPhrase(line: string): {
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
  return { title, part: null };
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
  const said = readPhrase(line);
  if (said.part) return said;
  const meal = MEALS.find(([, pattern]) => pattern.test(said.title));
  return { title: said.title, part: meal?.[0] ?? null };
}
