/**
 * "We land on Friday at 11:25" is still to come. An AI at times takes it for
 * "we have arrived". Then nothing on the plan is due, and nothing of it would
 * be kept, so the rules read it instead.
 */
import { type Around, readDay } from "@/features/add-plan/day-in-line";
import { travelModeIn } from "@/features/travel/modes";
import { readTold } from "./by-rules";
import type { Meant } from "./meant";
import { plainTimes } from "./spoken";

const LANDS = "(?:land(?:s|ing)?|touch(?:es|ing)? down)";
const GETS_THERE = new RegExp(
  `\\b(?:${LANDS}|arriv(?:es?|ing)|(?:gets?|getting) (?:in|into|there|here|to)|reach|(?:will|'ll) be (?:there|here))\\b`,
  "i",
);
/** It is over, or just now. */
const IS_THERE =
  /\b(?:landed|arrived|reached|touched down|made it|got|now|already|finally)\b/i;
const HOUR =
  /\b(?:(?:at|by|around|about) \d|\d{1,2}:\d\d\b|\d{1,2}\s?[ap]\.?m\b|noon\b|midnight\b)/i;

/** Whether they will get there on a day or at an hour that they name. */
function isToCome(said: string, around: Around): boolean {
  if (!GETS_THERE.test(said) || IS_THERE.test(said)) return false;
  const { day, outside } = readDay(said, around);
  return day !== null || outside !== null || HOUR.test(plainTimes(said));
}

const WE_LAND = new RegExp(
  `\\b(?:(?:we|i|they)(?:'re|'m|'ll| are| am| will)? (?:be )?)?${LANDS}\\b`,
  "i",
);
const WHERE = /^\s+(?:in|at)\s+/i;

/** "We land in Dorset at 3" as the rules know it: a flight that lands. */
function asFlight(said: string, where: string): string {
  const [lands] = (!travelModeIn(said) && said.match(WE_LAND)) || [];
  if (!lands) return said;
  const [before, after] = said.split(lands, 2);
  const place = where.trim();
  const behind = after.replace(WHERE, "");
  const isThere =
    place !== "" &&
    behind !== after &&
    behind.toLowerCase().startsWith(place.toLowerCase()) &&
    !/^[\p{L}\p{N}]/u.test(behind.slice(place.length));
  return isThere
    ? `${before}flight to ${place} lands${behind.slice(place.length)}`
    : `${before}flight lands${after}`;
}

/** The plans in what was taken for an arrival, or null where it is one. */
export function arrivalToCome(
  may: { do: string; what: string }[],
  said: string,
  around: Around,
  /** The day that was named before it, and whether it is what comes next. */
  { near, isNext }: { near?: string; isNext: boolean },
): Meant[] | null {
  const [first] = may;
  const isArrival = first && may.every((one) => one.do === "arrived");
  if (!isArrival || !isToCome(said, around)) return null;
  const told = readTold(asFlight(said, first.what), around).map(
    (one): Meant => ({
      said,
      may: one.may.flatMap((plan) =>
        plan.do === "plan"
          ? { ...(near && { near }), ...plan, ...(isNext && { isNext }) }
          : [],
      ),
    }),
  );
  const areAllPlans = told.every((one) => one.may.length > 0);
  return told.length > 0 && areAllPlans ? told : null;
}
