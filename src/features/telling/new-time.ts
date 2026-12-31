import { type Around, readDay } from "@/features/add-plan/day-in-line";
import type { PlanChange } from "@/features/itinerary/change-plan";
import {
  looseTimeStart,
  readByAMeal,
  readPhrase,
} from "@/features/itinerary/loose-time";
import { parseQuickActivity } from "@/features/itinerary/quick-add";
import { DAY_MINUTES, toClock, toMinutes } from "@/features/itinerary/slots";
import type { Activity } from "@/lib/database.types";
import { addDays } from "@/lib/dates";
import { plainTimes } from "./spoken";

const BY =
  /^(an?|half an?|\d+|two|three)( and a half)? (hour|minute|min|day)s? (later|earlier)$/i;
const COUNTS: Record<string, number> = { a: 1, an: 1, two: 2, three: 3 };
const NEXT_DAY = /^(?:the )?(?:next day|day after|following day)\b,?\s*/i;
const DAY_BEFORE = /^(?:the )?(?:previous day|day before)\b,?\s*/i;
const SAYS_HALF =
  /\d\s?[ap]m\b|\b(?:noon|midnight)\b|\b(?:0\d|1[3-9]|2[0-3]):/i;
const HALF_DAY = DAY_MINUTES / 2;
const DAWN = 5 * 60;
const EVENING = 17 * 60;
const LATE = 21 * 60;

const NO_HOUR = /^(?:any ?time|whenever|no (?:set |fixed )?(?:time|hour))$/i;

type Was = Pick<Activity, "title" | "day" | "start_time">;

/** "An hour later", "two days earlier". Null when that can't be. */
function shiftBy(to: string, was: Was): PlanChange | null {
  const match = to.match(BY);
  if (!match) return null;
  const [, much, andAHalf, unit, way] = match;
  const isHalf = /^half/i.test(much);
  const count =
    (isHalf ? 0.5 : (COUNTS[much.toLowerCase()] ?? Number(much))) +
    (andAHalf ? 0.5 : 0);
  const by = way.toLowerCase() === "later" ? count : -count;
  if (/^day/i.test(unit)) return { day: addDays(was.day, Math.trunc(by)) };
  if (!was.start_time) return null;
  const at = toMinutes(was.start_time) + by * (/^h/i.test(unit) ? 60 : 1);
  // Past midnight it is another day, which is hers to say.
  return at >= 0 && at < DAY_MINUTES ? { start_time: toClock(at) } : null;
}

/** "To 8" for a dinner at seven is eight in the evening. */
function likeBefore(clock: string, words: string, was: Was): string {
  if (SAYS_HALF.test(words) || !was.start_time) return clock;
  const before = toMinutes(was.start_time);
  const at = toMinutes(clock) % HALF_DAY;
  const near = (minutes: number) => {
    const apart = Math.abs(minutes - before);
    // From a party at eleven it is two hours to one.
    return before >= LATE ? Math.min(apart, DAY_MINUTES - apart) : apart;
  };
  return toClock(near(at) <= near(at + HALF_DAY) ? at : at + HALF_DAY);
}

/**
 * When a plan is moved to, out of "Sunday at 2", "8", "the afternoon" or "an
 * hour later". Null when the words are no time, or more than that.
 */
export function newTime(
  to: string,
  was: Was,
  around: Around,
): PlanChange | null {
  const words = plainTimes(to)
    .replace(/^(?:to|for|on|at)\s+/i, "")
    .trim();
  if (NO_HOUR.test(words)) return { start_time: null, place_at: null };
  const shifted = shiftBy(words, was);
  if (shifted || BY.test(words)) return shifted;

  const step = NEXT_DAY.test(words) ? 1 : DAY_BEFORE.test(words) ? -1 : 0;
  const { rest, day, part } = step
    ? {
        rest: words.replace(step > 0 ? NEXT_DAY : DAY_BEFORE, ""),
        day: addDays(was.day, step),
        part: null,
      }
    : readDay(words, { ...around, near: was.day });
  const onDay = day ? { day } : {};
  const when = rest.replace(/^(?:to|for|on|at|the|in the)\s+/i, "").trim();
  if (!when) {
    if (!day) return null;
    return part
      ? { ...onDay, start_time: null, place_at: looseTimeStart(part) }
      : onDay;
  }

  // Its own name says whether a bare hour is the evening's.
  const name = was.title.replace(/[\d:]+/g, " ");
  const own = parseQuickActivity(`${name} at ${when}`, part ?? undefined);
  const read = parseQuickActivity(`Plan at ${when}`, part ?? undefined);
  if (read?.title === "Plan" && read.start_time && own?.start_time) {
    const start_time = part
      ? own.start_time
      : likeBefore(own.start_time, when, was);
    // "Move the late party to midnight" is that same night.
    const isPastMidnight =
      was.start_time !== null &&
      toMinutes(was.start_time) >= EVENING &&
      toMinutes(start_time) < DAWN;
    return {
      ...(isPastMidnight && !day ? { day: addDays(was.day, 1) } : onDay),
      start_time,
      ...(read.end_time && { end_time: read.end_time }),
    };
  }
  const phrase = readPhrase(`Plan ${when}`);
  if (phrase.title === "Plan" && phrase.part) {
    return {
      ...onDay,
      start_time: null,
      place_at: looseTimeStart(phrase.part),
    };
  }
  const meal = readByAMeal(`Plan ${when}`);
  return meal?.title === "Plan"
    ? { ...onDay, start_time: null, place_at: meal.otherwise }
    : null;
}
