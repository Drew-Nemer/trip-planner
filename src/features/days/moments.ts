import { isOver, type Now, type Stop } from "@/features/board/stops";
import { partOfDay } from "@/features/itinerary/loose-time";
import { stampOf } from "@/features/itinerary/over";
import type { On, Where } from "@/features/now/where";
import { aheadOf, type DayFacts } from "@/features/now/where";
import { arrivesAt, saysItArrives } from "@/features/travel/arrival";
import { isTheJourney } from "@/features/travel/timing";
import type { Stamp } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import { daysBetween, formatMonthDay, formatTime } from "@/lib/dates";

/** One day of the trip, as its screen needs it. */
export type TripDay = {
  day: string;
  stops: Stop[];
  /** Where they sleep, on a night they did not just check in. */
  tonight: Activity | null;
};

/** What the clock says: the time, and where that is in the day. */
export type Clock = { now: Now; where: Where } | null;

/** Where a day stands: the plan it is about, and what lies either side. */
export type Moment = {
  /** Null on a day with nothing decided. */
  heading: Stop | null;
  /** The heading plan is over, and with it the day. */
  over: boolean;
  /** What she is at while the heading plan is still to come. */
  meanwhile: { name: string; until: string | null } | null;
  /** Under the heading: where and when, then what to do about it. */
  lines: string[];
  before: Stop[];
  after: Stop[];
};

const isFirm = ({ plan }: Stop) =>
  plan.status !== "idea" && plan.status !== "skipped";

const timeOf = (stamp: Stamp) => formatTime(stamp.slice(11, 16));
/** "6:20", in a line under a time that says AM or PM, as wide as her hair allows. */
const shortTimeOf = (stamp: Stamp) =>
  `${Number(stamp.slice(11, 13)) % 12 || 12}:${stamp.slice(14, 16)}`;

/** The part of an address that names the place: "Spruce Peak". */
const placeName = (stop: Stop) => {
  const first = stop.plan.location?.split(",")[0].trim();
  // A house number says nothing here, the opened plan has the address. And
  // "Dinner at Harrison's" needs no "Harrison's Restaurant" under it.
  return first && !/^\d/.test(first) && !names(stop, first) ? first : null;
};

/** Whether the plan's own name says where it is, by its first real word. */
const names = ({ name }: Stop, place: string) => {
  const word = place.split(" ").find((part) => part.length > 3);
  return name.includes(word ?? place);
};

/** "7:45 PM", or "Arrives 2:40 PM" while nobody said when it leaves. */
function timeWords({ plan, time, checkOut }: Stop): string {
  const arrives = checkOut ? null : arrivesAt(plan);
  if (arrives) return `Arrives ${formatTime(arrives)}`;
  // Under "Coach arrives in Dorset", a bare 9:30 would be when it gets there.
  if (time && !checkOut && saysItArrives(plan)) {
    return `Leaves ${formatTime(time)}`;
  }
  return time ? formatTime(time) : (partOfDay(plan) ?? "Any time");
}

/**
 * What she is at now, the one that began last. What only says "Morning" comes
 * after whatever has an hour.
 */
function onNow(stops: Stop[], where: Where): { stop: Stop; on: On } | null {
  for (const on of [...where.on, ...where.loose.on]) {
    const stop = stops.find(
      ({ plan, checkOut }) => plan.id === on.plan.id && !checkOut,
    );
    if (stop) return { stop, on };
  }
  return null;
}

const untilWhen = (name: string, { until, isGuess }: On) =>
  isGuess ? `Now: ${name}` : `${name} until ${timeOf(until)}`;

/**
 * The plan a day is about. Today it is the next one to set off for, or the
 * one under way when nothing follows. A day still to come opens with its
 * first plan, and a day gone by closes with its last.
 */
function headingOf(stops: Stop[], day: string, clock: Clock): Stop | null {
  const firm = stops.filter(isFirm);
  const last = firm.at(-1) ?? null;
  if (!clock || day > clock.now.today) return firm[0] ?? null;
  if (day < clock.now.today) return last;
  const { next, loose, anytime } = clock.where;
  return (
    firm.find(({ plan }) => plan.id === loose.next?.id) ??
    firm.find(
      ({ plan, checkOut }) =>
        plan.id === next?.plan.id && checkOut === next.isCheckOut,
    ) ??
    onNow(firm, clock.where)?.stop ??
    firm.find(({ plan }) => plan.id === anytime[0]?.id) ??
    last
  );
}

export function momentOf(
  { day, stops }: Pick<TripDay, "day" | "stops">,
  clockNow: Clock,
  facts: DayFacts,
): Moment {
  const heading = headingOf(stops, day, clockNow);
  if (!heading) {
    return {
      heading,
      over: false,
      meanwhile: null,
      lines: [],
      before: [],
      after: stops,
    };
  }
  const at = stops.indexOf(heading);
  const over = isOver(heading, facts.plans, clockNow?.now ?? null);
  const during =
    day === clockNow?.now.today ? onNow(stops, clockNow.where) : null;
  return {
    heading,
    over,
    meanwhile:
      during && during.stop !== heading
        ? {
            name: during.stop.name,
            until: during.on.isGuess ? null : shortTimeOf(during.on.until),
          }
        : null,
    lines: [
      [placeName(heading), timeWords(heading)].filter(Boolean).join(", "),
      over ? "Done" : whatToDo(heading, clockNow, facts),
    ].filter((line) => line !== null),
    before: stops.slice(0, at),
    after: stops.slice(at + 1),
  };
}

/** "Get ready from 6:20" until then, "Leave by 7:10" after it. Never both. */
function whatToDo(
  stop: Stop,
  clockNow: Clock,
  { plans, timings }: DayFacts,
): string | null {
  const { plan, time } = stop;
  if (clockNow?.now.today === stop.day) {
    const { next, step } = clockNow.where;
    if (next?.plan.id === plan.id) {
      if (step === "leave") return "Time to leave";
      // In a taxi to the lodge, they are not on their way to dinner yet.
      const isLater = next.leaveAt && stampOf(clockNow.now) < next.leaveAt;
      if (step === "on-the-way" && !isLater) return "On the way";
      if (next.readyAt && step !== "get-ready") {
        return `Get ready from ${shortTimeOf(next.readyAt)}`;
      }
      return next.leaveAt && next.leaveAt !== next.at
        ? `Leave by ${shortTimeOf(next.leaveAt)}`
        : null;
    }
    const now = onNow([stop], clockNow.where);
    if (now)
      return now.on.isGuess ? "Now" : `Until ${shortTimeOf(now.on.until)}`;
    return null;
  }
  if (stop.checkOut || !time || isTheJourney(plan)) return null;
  const { leaveAt } = aheadOf(plan, time, plans, timings);
  return leaveAt && `Leave by ${shortTimeOf(leaveAt)}`;
}

/** The same where there is room for a word or two: the day, seen from today. */
export const shortFactOf = (day: string, today: string | undefined) =>
  !today
    ? formatMonthDay(day)
    : day === today
      ? "Today"
      : awayOf(daysBetween(today, day));

const awayOf = (away: number) =>
  away === 1
    ? "Tomorrow"
    : away === -1
      ? "Yesterday"
      : away > 0
        ? `In ${away} days`
        : `${-away} days ago`;

/** Names longer than this leave no room for the time after them. */
const SHORT_NAME = 12;

/** Where she is in a day, in a few words: the small line under its name. */
export function factOf(
  { day, stops }: Pick<TripDay, "day" | "stops">,
  clockNow: Clock,
): string | null {
  if (!clockNow) return null;
  const { now, where } = clockNow;
  const away = daysBetween(now.today, day);
  if (away !== 0) return awayOf(away);

  const { next, step } = where;
  if (step === "leave") return "Time to leave";
  if (step === "get-ready") return "Time to get ready";
  const at = onNow(stops, where);
  if (step === "on-the-way" && at?.stop.plan.category !== "travel") {
    return "On the way";
  }
  if (at) {
    if (at.stop.name.length <= SHORT_NAME) {
      return untilWhen(at.stop.name, at.on);
    }
    return at.on.isGuess ? "Today" : `Busy until ${timeOf(at.on.until)}`;
  }
  // Nobody can say how long they are free before "the afternoon". And tomorrow's
  // first plan is what an evening with nothing left is about.
  if (where.loose.next || !next?.at.startsWith(now.today)) return "Today";
  const until = next.readyAt ?? next.leaveAt;
  // Long before a train gets in, they are on it.
  if (!until && arrivesAt(next.plan)) return "Today";
  return `Today, free until ${timeOf(until ?? next.at)}`;
}
