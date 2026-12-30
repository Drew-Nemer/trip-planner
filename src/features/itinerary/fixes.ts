/**
 * The one thing to do about a problem. A plan with a set time is never moved:
 * the other one is, and when neither can give way the app only opens the plan.
 */
import type { Activity, ActivityCategory, Trip } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
import { type DayContext, type PairProblem, pairProblem } from "./day-problems";
import { stayName } from "./days";
import { nearestFit } from "./fits";
import {
  dayStart,
  isFixed,
  type PlanSlot,
  slotOf,
  spanOf,
  toClock,
} from "./slots";

export type TripFix =
  /** Gives a plan these times, as long as it still has the ones it had. */
  | {
      do: "times";
      words: string;
      /** The same once it is done, for the notice that offers Undo. */
      done: string;
      planId: string;
      from: PlanSlot;
      to: PlanSlot;
    }
  /** Ticks off the ticket or pass a plan needs: it is in hand after all. */
  | { do: "ready"; words: string; done: string; planId: string }
  /** Opens the add panel for something that is missing. */
  | { do: "add"; words: string; category: ActivityCategory; day: string }
  /** Opens a plan, when only the traveller can say what should change. */
  | { do: "open"; words: string; planId: string };

/** Shorter than this and a plan is not worth cutting short. */
const WORTH_KEEPING = 30;

/** A plan's name, cut at a word so that a button or a short line stays short. */
export function brief(title: string, room = 18): string {
  const name = stayName(title.trim());
  if (name.length <= room) return name;
  // "Dinner at Hen of the Wood" is Dinner, once there is no room for more.
  const main = name.split(
    /\s+(?:at|to|in|on|with|from|for)\s+|\s*[,:(–-]\s+/i,
  )[0];
  if (main.length >= 4 && main.length <= room) return main;
  const cut = name.slice(0, room);
  const word = cut.lastIndexOf(" ");
  return `${(word >= 6 ? cut.slice(0, word) : cut.slice(0, room - 1)).trimEnd()}…`;
}

export const open = (plan: Activity, words = "Open it"): TripFix => ({
  do: "open",
  words,
  planId: plan.id,
});

function moveTo(plan: Activity, to: PlanSlot): TripFix {
  return {
    do: "times",
    words: `Move ${brief(plan.title)} to ${formatTime(to.start_time as string)}`,
    done: `${brief(plan.title)} is now at ${formatTime(to.start_time as string)}`,
    planId: plan.id,
    from: slotOf(plan),
    to,
  };
}

/** The first plan ending early enough for the second, if enough of it is left. */
function endSooner(
  first: Activity,
  second: Activity,
  problem: PairProblem,
  context: DayContext,
): TripFix | null {
  const before = spanOf(first);
  const after = spanOf(second);
  if (!before?.end || !after || !first.end_time) return null;
  // A ride takes as long as it takes.
  if (first.category === "travel") return null;
  const end = Math.floor((after.start - problem.lead) / 15) * 15;
  const left = end - before.start;
  if (left < WORTH_KEEPING || left < (before.end - before.start) / 2) {
    return null;
  }
  const to: PlanSlot = {
    ...slotOf(first),
    end_time: toClock(end - dayStart(first.day)),
  };
  if (pairProblem({ ...first, ...to }, second, context, true)) return null;
  return {
    do: "times",
    words: `End ${brief(first.title)} at ${formatTime(to.end_time as string)}`,
    done: `${brief(first.title)} now ends at ${formatTime(to.end_time as string)}`,
    planId: first.id,
    from: slotOf(first),
    to,
  };
}

/**
 * What to suggest for two plans that don't work together: move the later one,
 * or else end the earlier one sooner, or else move that. Whatever is suggested
 * has been checked against the rest of the day.
 */
export function fixForPair(
  first: Activity,
  second: Activity,
  problem: PairProblem,
  plans: Activity[],
  trip: Pick<Trip, "start_date" | "end_date">,
  context: DayContext,
  notBefore = 0,
): TripFix {
  const { tripMode } = context;
  if (!isFixed(second, tripMode)) {
    const to = nearestFit(second, plans, trip, context, notBefore);
    if (to) return moveTo(second, to);
  }
  if (!isFixed(first, tripMode)) {
    const sooner = endSooner(first, second, problem, context);
    if (sooner) return sooner;
    const to = nearestFit(first, plans, trip, context, notBefore);
    if (to) return moveTo(first, to);
  }
  return open(second);
}
