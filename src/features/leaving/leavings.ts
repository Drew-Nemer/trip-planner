import { stayPhrase } from "@/features/itinerary/days";
import { isReturn, isTimeIn } from "@/features/itinerary/kinds";
import { looseEnd } from "@/features/itinerary/loose-time";
import { DAY_MINUTES, toClock } from "@/features/itinerary/slots";
import { layOutRoute } from "@/features/stops/route";
import { arrivesAt, hourOf } from "@/features/travel/arrival";
import { isTheJourney, type PlanTiming } from "@/features/travel/timing";
import type { Stamp } from "@/lib/clock";
import type { Activity, Stop, Trip } from "@/lib/database.types";
import { addDays, eachDay } from "@/lib/dates";

/**
 * A day the travellers leave the place where their things are: home at the
 * start, one stay for the next, or the last one to go home. Which of the
 * three it is decides where its ticks are kept; see `check.ts`.
 */
export type Leaving = {
  day: string;
  kind: "start" | "move" | "home";
  /** What they leave, as in "Leaving Pine Lodge". Null when it has no name. */
  from: string | null;
  /** Where they go next, if a stay or a place says so. */
  to: string | null;
  /** The check-out time. */
  checkOut: string | null;
  /** How they leave: the train, the flight, the drive. */
  ride: {
    id: string;
    title: string;
    startTime: string | null;
    /** When it gets in, as long as nobody said when it leaves. */
    arrives?: string | null;
    /** When it is over for sure, for one without a time to leave. */
    overBy?: string | null;
    /** When to set off for it, when that is known. */
    leaveBy: string | null;
  } | null;
  /** When they have to be out, by whichever of the two comes first. */
  by: string | null;
};

/** The evening before starts here, as it does on the rest of the app. */
const EVENING = "18:00";
/** Someone running late is still packing, so the check stays this long. */
const GRACE_MINUTES = 60;

const isFirm = (plan: Activity) =>
  plan.status !== "idea" && plan.status !== "skipped";

const clock = (time: string) => time.slice(0, 5);

function earliest(...times: (string | null | undefined)[]): string | null {
  return times.filter((time) => time != null).sort()[0] ?? null;
}

/** The first journey of a day, or its first plan when leaving home. */
function rideOn(
  day: string,
  plans: Activity[],
  timings: ReadonlyMap<string, Pick<PlanTiming, "leaveBy">>,
  anyPlan: boolean,
): Leaving["ride"] {
  const setsOff = (plan: Activity) =>
    timings.get(plan.id)?.leaveBy ?? plan.leave_at ?? hourOf(plan) ?? "~";
  // The journey home is how they leave a stay, and never how they leave home.
  const isRide = (plan: Activity) =>
    !isReturn(plan) || (!anyPlan && isTheJourney(plan));
  const those = plans
    .filter((plan) => plan.day === day && !isTimeIn(plan) && isRide(plan))
    .sort((a, b) => setsOff(a).localeCompare(setsOff(b)));
  const ride =
    those.find((plan) => plan.category === "travel") ??
    (anyPlan ? those.find((plan) => plan.start_time !== null) : undefined);
  if (!ride) return null;
  const leaveBy = timings.get(ride.id)?.leaveBy ?? ride.leave_at;
  const arrives = arrivesAt(ride);
  const ends = looseEnd(ride);
  return {
    id: ride.id,
    title: ride.title,
    startTime: arrives ? null : ride.start_time && clock(ride.start_time),
    arrives: arrives && clock(arrives),
    overBy: arrives
      ? clock(arrives)
      : ends !== null && ends < DAY_MINUTES
        ? toClock(ends)
        : null,
    leaveBy: leaveBy && clock(leaveBy),
  };
}

/** "Pine Lodge", or "Pine Lodge and Room 12" when two are left together. */
const named = (stays: Activity[]) =>
  [...new Set(stays.map((stay) => stayPhrase(stay.title)))].join(" and ");

/**
 * Every day of a trip on which the travellers leave a place, in order. Stays
 * say it best: each one's last day. Where there is no stay, the trip's stops
 * and dates say it, so a trip with nothing booked still has a day of leaving
 * home and one of going back.
 */
export function leavingsOf(
  trip: Pick<Trip, "start_date" | "end_date">,
  activities: Activity[],
  stops: Stop[] = [],
  timings: ReadonlyMap<string, Pick<PlanTiming, "leaveBy">> = new Map(),
): Leaving[] {
  const plans = activities.filter(isFirm);
  const stays = plans.filter(
    (plan): plan is Activity & { end_day: string } =>
      plan.category === "lodging" &&
      plan.end_day !== null &&
      plan.end_day > plan.day,
  );
  const legs = layOutRoute(stops, eachDay(trip.start_date, trip.end_date));
  const placeOn = (day: string) =>
    legs.findLast((leg) => leg.from <= day)?.stop.place ?? null;

  const found = new Map<string, Leaving>();
  const add = (
    leaving: Pick<Leaving, "day" | "kind" | "from" | "to" | "checkOut">,
  ) => {
    const ride = rideOn(leaving.day, plans, timings, leaving.kind === "start");
    found.set(leaving.day, {
      ...leaving,
      ride,
      by: earliest(leaving.checkOut, ride?.leaveBy ?? ride?.startTime),
    });
  };

  add({
    day: trip.start_date,
    kind: "start",
    from: "home",
    to:
      named(stays.filter((stay) => stay.day === trip.start_date)) ||
      placeOn(trip.start_date),
    checkOut: null,
  });

  for (const day of new Set(stays.map((stay) => stay.end_day).sort())) {
    const left = stays.filter((stay) => stay.end_day === day);
    // The next stay, or the one they still have after a night elsewhere.
    const next = stays.filter((stay) => stay.day <= day && stay.end_day > day);
    const later = stays.some((stay) => stay.day > day);
    const goesHome =
      next.length === 0 &&
      !later &&
      (day >= trip.end_date ||
        plans.some(
          (plan) =>
            plan.day === day &&
            plan.category === "travel" &&
            /\bhome\b/i.test(plan.title),
        ));
    add({
      day,
      kind: goesHome ? "home" : "move",
      from: named(left),
      to: goesHome
        ? "home"
        : named(next) || (legs.length > 1 ? placeOn(day) : null),
      checkOut: earliest(
        ...left.map((stay) => stay.end_time && clock(stay.end_time)),
      ),
    });
  }

  // A stop with no stay of its own is still a place to leave.
  legs.forEach((leg, at) => {
    const next = legs[at + 1];
    if (!next || found.has(next.from)) return;
    const stayingOn = stays.some(
      (stay) => stay.day < next.from && stay.end_day > next.from,
    );
    if (stayingOn) return;
    add({
      day: next.from,
      kind: "move",
      from: leg.stop.place,
      to: next.stop.place,
      checkOut: null,
    });
  });

  const all = () =>
    [...found.values()].sort((a, b) => a.day.localeCompare(b.day));
  if (
    trip.end_date > trip.start_date &&
    !all().some((leaving) => leaving.kind === "home")
  ) {
    add({
      day: trip.end_date,
      kind: "home",
      from: placeOn(trip.end_date),
      to: "home",
      checkOut: null,
    });
  }
  return all();
}

/** When a leaving is on someone's mind. */
export type LeavingNow = { leaving: Leaving; when: "evening" | "day" };

function minutesAfter(time: string, minutes: number): string {
  const [hours, mins] = time.split(":").map(Number);
  const at = Math.min(hours * 60 + mins + minutes, 24 * 60 - 1);
  return `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;
}

/**
 * The leaving to show at this moment: today's until they should be gone, or
 * tomorrow's from the evening on. Null the rest of the time, so it is never
 * on the screen when nobody is going anywhere. Whether they are done with it
 * is for `check.ts` to say.
 */
export function leavingAt(leavings: Leaving[], now: Stamp): LeavingNow | null {
  const [today, time] = [now.slice(0, 10), now.slice(11, 16)];
  const onTheDay = leavings.find(({ day, by, ride }) => {
    if (day !== today) return false;
    if (by) return time <= minutesAfter(by, GRACE_MINUTES);
    // Nobody said when they leave, but by then they have.
    return !ride?.overBy || time < ride.overBy;
  });
  if (onTheDay) return { leaving: onTheDay, when: "day" };
  if (time < EVENING) return null;
  const tomorrow = addDays(today, 1);
  const next = leavings.find(({ day }) => day === tomorrow);
  return next ? { leaving: next, when: "evening" } : null;
}
