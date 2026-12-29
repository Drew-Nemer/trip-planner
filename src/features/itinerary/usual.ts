/**
 * How long a kind of plan usually takes and the hours it usually starts in.
 * Only ever used to suggest: a plan nobody gave an end, or a wish that has no
 * time yet. These are our own rough guesses, not a place's opening hours, so
 * anything built on them is worded as a suggestion and is easy to change.
 */
import type { Activity } from "@/lib/database.types";
import { planKind } from "./kinds";

export type Usual = {
  minutes: number;
  /** The earliest and latest it usually starts, in minutes after midnight. */
  from: number;
  to: number;
};

const at = (hours: number, minutes = 0) => hours * 60 + minutes;

const usual = (minutes: number, from: number, to: number): Usual => ({
  minutes,
  from,
  to,
});

type Worded = [RegExp, Usual];

const ALL_DAY: Worded = [
  /\b(?:ski|snowboard|full|whole|all)[ -]?day\b|\bday trip\b|\btheme park\b/i,
  usual(360, at(9), at(10, 30)),
];
const SKIING: Worded = [
  /\b(?:ski(?:ing)?|snowboard(?:ing)?)\b/i,
  usual(240, at(9), at(13)),
];
/** What a meal and an outing are both named after. */
const EITHER: Worded[] = [
  [/\b(?:breakfast|brunch)\b/i, usual(60, at(8), at(11))],
  [/\blunch\b/i, usual(75, at(11, 30), at(14))],
  [/\b(?:dinner|supper)\b/i, usual(90, at(17), at(20, 30))],
  [/\bapr[eè]s[ -]?ski\b/i, usual(75, at(15), at(20))],
  [/\b(?:fireworks|stargaz\w*|northern lights)\b/i, usual(60, at(19), at(22))],
  [/\b(?:evening|night|jazz|karaoke|club)\b/i, usual(120, at(19), at(21, 30))],
];
/** Words that say more than the kind does. The first that matches wins. */
const BY_WORDS: Partial<Record<Activity["category"], Worded[]>> = {
  activity: [ALL_DAY, ...EITHER, SKIING],
  food: EITHER,
};

const BY_KIND: Record<string, Usual> = {
  Breakfast: usual(60, at(8), at(11)),
  Café: usual(45, at(8), at(17)),
  Drinks: usual(75, at(16), at(21, 30)),
  Food: usual(75, at(11, 30), at(20)),
  "Photo spot": usual(30, at(8, 30), at(16, 30)),
  Snow: usual(90, at(9), at(15, 30)),
  Spa: usual(120, at(9), at(18)),
  Museum: usual(120, at(10), at(15, 30)),
  Show: usual(150, at(18), at(20, 30)),
  Shopping: usual(90, at(10), at(18)),
  Tour: usual(120, at(9), at(16)),
  Outdoors: usual(120, at(9), at(15, 30)),
  Water: usual(120, at(9), at(17)),
  "Get ready": usual(45, at(7), at(20)),
};

const OTHERWISE = usual(90, at(9), at(20));

export function usualFor(plan: Pick<Activity, "title" | "category">): Usual {
  const worded = BY_WORDS[plan.category]?.find(([words]) =>
    words.test(plan.title),
  );
  return worded?.[1] ?? BY_KIND[planKind(plan).label] ?? OTHERWISE;
}
