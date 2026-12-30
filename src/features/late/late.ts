/**
 * What running late does to the rest of today. The clock of a day is counted
 * through the whole trip, as in `itinerary/slots`, so a night that runs past
 * midnight is still one stretch.
 */
import { isMoment, isReturn } from "@/features/itinerary/kinds";
import {
  DAY_MINUTES,
  dayStart,
  isFirm,
  isFixed,
  isStay,
  type PlanSlot,
  runsToTimetable,
  shifted,
  slotOf,
  spanOf,
  toClock,
  toMinutes,
} from "@/features/itinerary/slots";
import { type Ride, rideTimes } from "@/features/travel/rides";
import { isTheJourney, type PlanTiming } from "@/features/travel/timing";
import type { Activity, TravelMode } from "@/lib/database.types";

/**
 * Why something can't simply be put later: somebody expects them, or it goes
 * at its own time. Checking in only gets easier; checking out does not.
 */
type Fixed = "booked" | "timetable" | "check-in" | "check-out";

/** One thing with a time, with what running late needs to know about it. */
export type LateStop = {
  id: string;
  title: string;
  slot: PlanSlot;
  /** From when to when it is on. With no end, a usual length. */
  start: number;
  end: number;
  /** When it first needs something: getting ready, setting off, or itself. */
  begins: number;
  /** Minutes left over on the way there, which can be used up. */
  spare: number;
  fixed: Fixed | null;
  /** It leaves without them: how much of the time to spare is left matters. */
  departs: boolean;
  /** People's ids, or null for everyone. */
  goers: readonly string[] | null;
  phone: string | null;
};

export type LateMove = {
  id: string;
  title: string;
  from: PlanSlot;
  to: PlanSlot;
};

/** Something that won't wait, and that they would be late for. */
export type LateTrouble = {
  why: "booked" | "timetable" | "ride" | "check-out" | "midnight";
  id: string;
  title: string;
  /** When it starts, or when the train or the ride there leaves. */
  at: string;
  /** When they would be there instead. */
  arrive: string;
  /** People's ids, or null for everyone. */
  goers: readonly string[] | null;
  phone: string | null;
};

/** A departure they still make, with less time to spare than planned. */
export type LateTight = { id: string; title: string; left: number };

/** A plan to leave out for the sake of what won't wait. */
export type LateSkip = {
  id: string;
  title: string;
  /** What they are on time for without it, or null when only less late. */
  makes: { title: string; at: string } | null;
};

export type Late = {
  moves: LateMove[];
  troubles: LateTrouble[];
  tight: LateTight[];
  skip: LateSkip | null;
};

/** Free time counts as nearly used up this long before the next plan. */
const SOON = 60;

function fixedBy(plan: Activity, tripMode: TravelMode): Fixed | null {
  if (isStay(plan)) return "check-in";
  if (!isFixed(plan, tripMode)) return null;
  return plan.status === "booked" && !runsToTimetable(plan, tripMode)
    ? "booked"
    : "timetable";
}

/** The trip's plans with a time that are still going ahead, in time order. */
export function lateStops(
  plans: Activity[],
  {
    timings,
    drives = new Map(),
    tripMode,
    goers,
    apart,
  }: {
    timings: ReadonlyMap<string, PlanTiming>;
    /** Minutes on the road, by `legKey`. */
    drives?: ReadonlyMap<string, number>;
    tripMode: TravelMode;
    goers: (plan: Activity) => readonly string[] | null;
    apart?: (one: Activity, other: Activity) => boolean;
  },
): LateStop[] {
  // Also from a plan that is done: that is where the ride sets off.
  const rides = rideTimes(
    plans.filter((plan) => !plan.on_shelf),
    drives,
    apart,
  );
  const going = plans.filter(
    (plan) => isFirm(plan) && plan.status !== "done" && !plan.on_shelf,
  );
  const starts = going.flatMap((plan): LateStop[] => {
    if (!plan.start_time) return [];
    const from = dayStart(plan.day);
    const start = from + toMinutes(plan.start_time);
    const timing = timings.get(plan.id);
    const fixed = fixedBy(plan, tripMode);
    // A shuttle that goes at 1:40 has no minutes left over before that.
    const isCaught = fixed === "timetable" && !runsToTimetable(plan, tripMode);
    const begins = timing?.getReadyBy ?? timing?.leaveBy ?? plan.leave_at;
    return [
      {
        id: plan.id,
        title: plan.title,
        slot: slotOf(plan),
        start,
        end: endOf(plan, start, timing, rides.get(plan.id)),
        begins: Math.min(start, begins ? from + toMinutes(begins) : start),
        spare: isCaught ? 0 : (timing?.spareMinutes ?? 0),
        fixed,
        departs: runsToTimetable(plan, tripMode),
        goers: goers(plan),
        phone: plan.phone,
      },
    ];
  });
  const checkOuts = going.flatMap((plan): LateStop[] => {
    if (!isStay(plan) || !plan.end_day || !plan.end_time) return [];
    const at = dayStart(plan.end_day) + toMinutes(plan.end_time);
    // Whoever took the early train has left the room by then.
    const hasLeft = going.some(
      (other) =>
        other.category === "travel" &&
        (!isReturn(other) || isTheJourney(other)) &&
        other.day === plan.end_day &&
        other.start_time !== null &&
        other.start_time < (plan.end_time as string),
    );
    if (hasLeft) return [];
    return [
      {
        id: plan.id,
        title: plan.title,
        slot: { ...slotOf(plan), day: plan.end_day, start_time: plan.end_time },
        start: at,
        end: at,
        begins: at,
        spare: 0,
        fixed: "check-out",
        departs: false,
        goers: goers(plan),
        phone: plan.phone,
      },
    ];
  });
  const inOrder = [...starts, ...checkOuts].sort((a, b) => a.start - b.start);
  // A guessed length never runs into what the same people do next.
  return inOrder.map((stop, index) => {
    if (stop.slot.end_time || stop.end === stop.start) return stop;
    const next = inOrder
      .slice(index + 1)
      .find((other) => other.start > stop.start && meet(stop, other));
    return next ? { ...stop, end: Math.min(stop.end, next.start) } : stop;
  });
}

function endOf(
  plan: Activity,
  start: number,
  timing: PlanTiming | undefined,
  ride: Ride | undefined,
) {
  if (isStay(plan) || isMoment(plan)) return start;
  if (plan.category === "travel" && !plan.end_time) {
    const known = plan.travel_minutes ?? ride?.minutes ?? timing?.travelMinutes;
    return start + (known ?? 0);
  }
  return spanOf(plan, true)?.end ?? start;
}

const meet = (one: LateStop, other: LateStop) =>
  !one.goers ||
  !other.goers ||
  one.goers.some((id) => other.goers?.includes(id));

const isOn = ({ start, end }: LateStop, now: number) =>
  start <= now && now < end;

/** What is on now, and what is still to come today. */
export function restOfToday(stops: LateStop[], now: number): LateStop[] {
  const tomorrow = (Math.floor(now / DAY_MINUTES) + 1) * DAY_MINUTES;
  return stops.filter(
    (stop) => isOn(stop, now) || (stop.start > now && stop.start < tomorrow),
  );
}

/**
 * Whether being late can be about anything now: something is still to come
 * today, and they are at something, on their way, or nearly due to be.
 */
export function canBeLate(stops: LateStop[], now: number): boolean {
  const rest = restOfToday(stops, now);
  const next = rest.find((stop) => stop.start > now);
  if (!next) return false;
  return (
    rest.some((stop) => isOn(stop, now)) ||
    now >= Math.min(next.begins, next.start - SOON)
  );
}

/** Who is about today, when not everybody does the same. Empty when they do. */
export function peopleApart(stops: LateStop[], now: number): string[] {
  const rest = restOfToday(stops, now);
  const isSplit = rest.some((one) => rest.some((other) => !meet(one, other)));
  return isSplit ? everyoneIn(rest) : [];
}

const everyoneIn = (stops: LateStop[]) => [
  ...new Set(stops.flatMap(({ goers }) => goers ?? [])),
];

/** How one person's day is going: how far behind, and free from when. */
type Going = { behind: number; free: number | null; isLost: boolean };

/** Stands for all of them on a day when nobody is named. */
const SOMEBODY = "";

/**
 * What being this many minutes late does to the rest of today. The plan under
 * way runs on. Free time is used up first, so a plan moves only by what is
 * left, and nothing moves once the day fits again. A booking never moves, and
 * neither does a train or a shuttle: those they would be late for are named
 * instead, and what the same people do after one is left alone.
 *
 * With nothing under way, they are late for the next plan by all of it. Two
 * people who do different things are each late on their own: only a plan they
 * share makes one wait for the other.
 *
 * When something would be missed only for a plan that comes before it, leaving
 * that plan out is what to do, not moving it on top of the other.
 */
export function runLate(
  stops: LateStop[],
  now: number,
  minutes: number,
  /** Who is late, or null for everyone. */
  who: string | null = null,
): Late {
  const late = runThrough(stops, now, minutes, who, null);
  const missed = late.troubles.find(({ why }) => WONT_WAIT.has(why));
  if (!missed) return late;
  const wontWait = stops.find((stop) => stop.id === missed.id);
  if (!wontWait) return late;
  // The last one before it first: what comes earlier they may be on time for.
  for (const { id, title, from, to } of late.moves.toReversed()) {
    const stop = stops.find((one) => one.id === id);
    if (from.start_time === to.start_time || !stop) continue;
    if (stop.start >= wontWait.start || !meet(stop, wontWait)) continue;
    const without = runThrough(stops, now, minutes, who, id);
    const still = without.troubles.find((one) => one.id === missed.id);
    if (!still) {
      const makes = { title: missed.title, at: missed.at };
      return { ...without, skip: { id, title, makes } };
    }
    // A table may be held for a few minutes, but a train is gone.
    if (missed.why === "booked" && still.arrive < missed.arrive) {
      return { ...without, skip: { id, title, makes: null } };
    }
  }
  return late;
}

const WONT_WAIT: ReadonlySet<LateTrouble["why"]> = new Set([
  "booked",
  "timetable",
  "ride",
]);

function runThrough(
  stops: LateStop[],
  now: number,
  minutes: number,
  who: string | null,
  /** The id of a plan that is left out. */
  leftOut: string | null,
): Late {
  const late: Late = { moves: [], troubles: [], tight: [], skip: null };
  const rest = restOfToday(stops, now);
  const named = everyoneIn(rest);
  const people = new Map(
    (named.length > 0 ? named : [who ?? SOMEBODY]).map(
      (id): [string, Going] => [
        id,
        {
          behind: who === null || who === id ? minutes : 0,
          free: null,
          isLost: false,
        },
      ],
    ),
  );

  for (const stop of rest) {
    const { id, title, slot, fixed } = stop;
    const going = [...people]
      .filter(([person]) => !stop.goers || stop.goers.includes(person))
      .map(([, one]) => one)
      .filter(({ isLost }) => !isLost);
    const isUnderWay = stop.start <= now;
    const behind = Math.max(
      0,
      ...going.map((one) =>
        isUnderWay || one.free === null
          ? one.behind
          : one.behind - Math.max(0, stop.begins - one.free),
      ),
    );
    /** Everyone who goes is this far behind once it is over. */
    const after = (by: number) => {
      for (const one of going) {
        one.behind = by;
        one.free = Math.max(one.free ?? 0, stop.end);
      }
    };
    const breaks = (why: LateTrouble["why"], by: number) => {
      const clock =
        (why === "ride" ? slot.leave_at : slot.start_time) ??
        toClock(stop.start);
      late.troubles.push({
        why,
        id,
        title,
        at: clock,
        arrive: toClock(toMinutes(clock) + by),
        goers: stop.goers,
        phone: stop.phone,
      });
    };

    if (id === leftOut) {
      // They are free from when it would have begun.
      for (const one of going) {
        one.behind = behind;
        one.free = Math.max(one.free ?? 0, stop.begins);
      }
    } else if (behind === 0) {
      after(0);
    } else if (isUnderWay) {
      if (slot.end_time && !fixed) {
        const end_time = toClock(toMinutes(slot.end_time) + behind);
        late.moves.push({ id, title, from: slot, to: { ...slot, end_time } });
      }
      after(behind);
    } else if (fixed === "check-in") {
      after(behind);
    } else if (fixed === "check-out") {
      breaks(fixed, behind);
      after(behind);
    } else if (fixed) {
      const over = behind - stop.spare;
      if (over > 0) {
        const isRide = fixed === "timetable" && !stop.departs;
        breaks(isRide ? "ride" : fixed, over);
        for (const one of going) one.isLost = true;
      } else {
        if (stop.departs) late.tight.push({ id, title, left: -over });
        after(0);
      }
    } else {
      const to = shifted(slot, behind);
      if (to) {
        late.moves.push({ id, title, from: slot, to });
        after(behind);
      } else {
        breaks("midnight", behind);
        for (const one of going) one.isLost = true;
      }
    }
  }
  // That something runs on is only worth writing down when it moves the rest.
  const isRest = late.moves.some(
    ({ from, to }) => from.start_time !== to.start_time,
  );
  return isRest ? late : { ...late, moves: [] };
}
