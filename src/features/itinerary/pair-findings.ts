/**
 * Reads a trip's plans in the order they happen and says, for each, whether
 * the one before it leaves enough time.
 */
import type { Ride } from "@/features/travel/rides";
import { formatDrive } from "@/features/travel/timing";
import type { Activity, Trip } from "@/lib/database.types";
import { formatShortDay, formatTime } from "@/lib/dates";
import {
  type DayContext,
  inOrder,
  type PairProblem,
  pairProblem,
} from "./day-problems";
import { finding, type TripFinding } from "./finding";
import { brief, fixForPair } from "./fixes";
import { isFirm, runsToTimetable, spanOf, toClock } from "./slots";

/** With this long between two plans, the first has no hold on the second. */
const LONG_GAP = 360;

type Timed = { plan: Activity; start: number; end: number | null };

const at = (clock: string | null) => formatTime(clock as string);
const isTravel = (plan: Activity) => plan.category === "travel";

/** "gets in at about 5:35 PM", for a ride that nobody gave an end. */
function getsIn(plan: Activity, ride: Ride): string {
  const start = spanOf(plan)?.start ?? 0;
  const end = start + ride.minutes;
  return ride.locked
    ? `gets in at ${formatTime(toClock(end))}`
    : `gets in at about ${formatTime(toClock(Math.round(end / 5) * 5))}`;
}

/** "runs until 5 PM", or "gets in at 5 PM" for a journey. */
function over(plan: Activity, ride?: Ride): string {
  if (ride) return getsIn(plan, ride);
  return `${isTravel(plan) ? "gets in at" : "runs until"} ${at(plan.end_time)}`;
}

/** "ends at 5 PM", or "gets in at 5 PM" for a journey. */
function ends(plan: Activity): string {
  return `${isTravel(plan) ? "gets in" : "ends"} at ${at(plan.end_time)}`;
}

function inWords(
  first: Activity,
  second: Activity,
  { kind, short, lead, journey, overlaps }: PairProblem,
  context: DayContext,
): { text: string; short: string } {
  const starts = runsToTimetable(second, context.tripMode)
    ? "leaves"
    : "starts";
  const begin = `${starts} at ${at(second.start_time)}`;
  const name = (room: number) => brief(first.title, room);
  const ride = context.rides.get(first.id);

  if (kind === "clash") {
    if (
      first.day === second.day &&
      first.start_time?.slice(0, 5) === second.start_time?.slice(0, 5)
    ) {
      return {
        text: `${first.title} and ${second.title} are both at ${at(second.start_time)} on ${formatShortDay(second.day)}.`,
        short: `Same time as ${name(28)}`,
      };
    }
    return {
      text: `${second.title} ${begin}, while ${first.title} ${over(first)}.`,
      short: `Overlaps ${name(18)} by ${formatDrive(short)}`,
    };
  }
  if (kind === "missed" && overlaps) {
    return {
      text: `${second.title} ${begin}, while ${first.title} ${over(first)}.`,
      short: isTravel(first)
        ? `Leaves before ${name(18)} gets in`
        : `Leaves before ${name(18)} is over`,
    };
  }
  if (kind === "missed" || kind === "tight") {
    const late = `${journey?.locked ? "" : "About "}${formatDrive(short)}`;
    const leaveAt = second.leave_at;
    if (leaveAt && second.travel_minutes === null) {
      return {
        text: `Leaving for ${second.title} is set for ${at(leaveAt)}, but ${first.title} ${over(first, ride)}.`,
        short: `${late} late from ${name(18)}`,
      };
    }
    if (ride) {
      const on = (journey?.minutes ?? 0) - ride.minutes;
      const there = `${journey?.locked ? "" : "about "}${formatDrive(on)} from there`;
      return {
        text: `${first.title} ${getsIn(first, ride)} and ${second.title} ${begin}${on > 0 ? `, ${there}` : ""}.`,
        short: `${late} late from ${name(18)}`,
      };
    }
    const trip = formatDrive(journey?.minutes ?? 0);
    const between = journey?.guess
      ? `, and they look about ${trip} apart on the map`
      : `, with ${journey?.locked ? "" : "about "}${trip} of travel between them`;
    return {
      text: `${first.title} ${ends(first)} and ${second.title} ${begin}${between}.`,
      short: `${late} late from ${name(18)}`,
    };
  }
  if (kind === "ready") {
    const start = spanOf(second)?.start ?? 0;
    return {
      text: `Getting ready for ${second.title} starts at ${formatTime(toClock(start - lead + (ride?.minutes ?? 0)))}, while ${first.title} ${over(first, ride)}.`,
      short: `${formatDrive(short)} short to get ready`,
    };
  }
  return {
    text: `${first.title} ${ride ? getsIn(first, ride) : ends(first)} and ${second.title} ${begin}. Most airlines ask for more time than that.`,
    short: `Only ${formatDrive(lead - short)} before it leaves`,
  };
}

/** Everything wrong between plans that follow each other, in day order. */
export function pairFindings(
  activities: Activity[],
  trip: Pick<Trip, "start_date" | "end_date">,
  context: DayContext,
  {
    isOver,
    now,
  }: {
    isOver: (plan: Activity) => boolean;
    /** The day and minute it is, so that nothing is moved into the past. */
    now?: { day: string; minute: number };
  },
): TripFinding[] {
  const plans = activities.filter(isFirm);
  const timed: Timed[] = plans
    .flatMap((plan) => {
      const span = spanOf(plan);
      return span ? [{ plan, ...span }] : [];
    })
    .sort((a, b) => a.start - b.start);

  const found: TripFinding[] = [];
  const say = (one: Activity, two: Activity): boolean => {
    const [first, second] = inOrder(one, two, context);
    const problem = pairProblem(first, second, context);
    if (!problem) return false;
    found.push(
      finding(problem.kind, {
        day: second.day,
        plans: [first, second],
        ...inWords(first, second, problem, context),
        weight: problem.pressing ? "fix" : "look",
        fix: fixForPair(
          first,
          second,
          problem,
          plans,
          trip,
          context,
          now?.day === second.day ? now.minute : 0,
        ),
      }),
    );
    return true;
  };

  timed.forEach((next, index) => {
    if (isOver(next.plan)) return;
    const before = timed
      .slice(0, index)
      .filter(({ plan }) => !context.apart(plan, next.plan));
    const during = before.filter(
      ({ start, end }) =>
        start === next.start || (end !== null && end > next.start),
    );
    // One word about a plan is enough: both at once says more than too late.
    if (during.map(({ plan }) => say(plan, next.plan)).includes(true)) return;
    // Whichever is over last is where they come from.
    const from = before
      .filter((one) => !during.includes(one))
      .sort((a, b) => (a.end ?? a.start) - (b.end ?? b.start))
      .at(-1);
    if (from && next.start - (from.end ?? from.start) <= LONG_GAP) {
      say(from.plan, next.plan);
    }
  });
  return found;
}
