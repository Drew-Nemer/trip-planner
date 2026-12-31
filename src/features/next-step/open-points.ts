/**
 * What is still to settle on a trip before they leave, in the order it is
 * easiest to do: what isn't there at all (`stepsOf`), then the plans that
 * aren't settled yet (`stillOpen`, the rule of the ticket symbol). It has no
 * rules of its own, so it never says something the plans themselves don't.
 */
import { byTime } from "@/features/itinerary/days";
import type { TripFinding } from "@/features/itinerary/finding";
import { partOfDay } from "@/features/itinerary/loose-time";
import { isStay } from "@/features/itinerary/slots";
import { allStillOpen, type StillOpen } from "@/features/still-open/open";
import type { Activity, Trip } from "@/lib/database.types";
import {
  addDays,
  daysBetween,
  formatDays,
  formatMonthDay,
  formatTime,
  formatWeekday,
} from "@/lib/dates";
import { type NextStep, type StepPlace, stepsOf } from "./steps";

export type OpenPoint = {
  /** What `skipped.ts` remembers it by. For a missing thing, its step's. */
  id: string;
  /** "No way home yet", or the plan's name. */
  title: string;
  /** "Sun", or "Sat 7 PM, not booked yet". */
  about: string | null;
} & (
  | {
      is: "missing";
      kind: NextStep["kind"];
      /** Opens the add panel, with its question over the line. */
      start: NextStep["start"];
    }
  | { is: "plan"; plan: Activity }
  | { is: "pack"; href: string }
);

type Facts = {
  trip: Pick<Trip, "start_date" | "end_date">;
  /** The trip's places in order, with the days spent at each. */
  places: StepPlace[];
  plans: Activity[];
  /** From `getTripChecks`: what is open, and what somebody has said is fine. */
  findings: TripFinding[];
  fine: Pick<TripFinding, "kind" | "key">[];
};

/** None for a trip with no plans, which says itself what to do first. */
export function openPoints({
  trip,
  places,
  plans,
  findings,
  fine,
}: Facts): OpenPoint[] {
  const placed = plans.filter(
    ({ status, on_shelf }) => status !== "skipped" && !on_shelf,
  );
  if (placed.length === 0) return [];
  const on = dayWordIn(trip);
  const missing = stepsOf({ trip, places, plans })
    // Nobody has to do anything on a trip.
    .filter((step) => step.kind !== "do" && !isFine(step, fine))
    .map(({ id, kind, start }): OpenPoint => {
      const words =
        kind === "stay"
          ? bedWords(start, placed.some(isStay), on)
          : {
              title: `No way ${kind === "between" ? `to ${townOn(start.day, places)}` : kind} yet`,
              about: on(start.day),
            };
      return { is: "missing", id, kind, start, ...words };
    });
  const open = allStillOpen(findings, placed);
  const toSettle = placed
    .filter(({ id }) => open[id])
    .sort((a, b) => a.day.localeCompare(b.day) || byTime(a, b))
    .map(
      (plan): OpenPoint => ({
        is: "plan",
        id: `open ${plan.id}`,
        plan,
        title: plan.title,
        about: planWords(plan, open[plan.id], on),
      }),
    );
  return [...missing, ...toSettle];
}

const isFine = ({ kind }: NextStep, fine: Facts["fine"]) =>
  fine.some((one) =>
    kind === "stay"
      ? one.kind === "no-stay"
      : one.kind === "no-way" && one.key.endsWith(`:${kind}`),
  );

const townOn = (day: string, places: StepPlace[]) =>
  places
    .find(({ from }) => from === day)
    ?.name?.split(",")[0]
    .trim() || "the next place";

/** "No bed yet" on a trip without any, or else the nights that have none. */
function bedWords(
  { day, stayUntil }: NextStep["start"],
  hasStay: boolean,
  on: DayWord,
) {
  const out = stayUntil ?? addDays(day, 1);
  const days = daysWords(day, out, on);
  if (!hasStay) return { title: "No bed yet", about: days };
  if (daysBetween(day, out) > 1) {
    return { title: `No bed from ${days}`, about: null };
  }
  const night = on(day);
  return {
    title: isDate(night) ? `No bed on ${night}` : `No bed for ${night} night`,
    about: null,
  };
}

/** "Sat 7 PM, not booked yet", or "Jan 8, 7 PM, not booked yet". */
function planWords(plan: Activity, { words }: StillOpen, on: DayWord): string {
  const day = on(plan.day);
  const time = plan.start_time
    ? formatTime(plan.start_time)
    : partOfDay(plan)?.toLowerCase();
  const when = isStay(plan)
    ? daysWords(plan.day, plan.end_day ?? plan.day, on)
    : [day, time].filter(Boolean).join(isDate(day) ? ", " : " ");
  return `${when}, ${words[0].toLowerCase()}${words.slice(1)}`;
}

/** From this many days on, a weekday comes twice. */
const A_WEEK = 7;

/** "Fri", or "Jan 8" on a trip that has two Fridays. */
type DayWord = (day: string) => string;
const dayWordIn =
  (trip: Facts["trip"]): DayWord =>
  (day) =>
    daysBetween(trip.start_date, trip.end_date) < A_WEEK &&
    trip.start_date <= day &&
    day <= trip.end_date
      ? formatWeekday(day).slice(0, 3)
      : formatMonthDay(day);

const isDate = (word: string) => /\d/.test(word);

/** "Fri to Sun", or "Jan 8 to 12". */
function daysWords(from: string, to: string, on: DayWord): string {
  if (to <= from) return on(from);
  return isDate(on(from)) || isDate(on(to))
    ? formatDays(from, to).replace(" – ", " to ")
    : `${on(from)} to ${on(to)}`;
}
