import { placeName } from "@/features/day-list/detail";
import { byTime, stayName } from "@/features/itinerary/days";
import {
  isGettingReady,
  isReturn,
  isTimeIn,
  returnsTo,
} from "@/features/itinerary/kinds";
import type { Activity, TravelMode } from "@/lib/database.types";
import { hourOf, isArrival } from "./arrival";
import { overAt, stayAt, staysIn } from "./base";
import { guessWalk, type Point } from "./distance";
import { type Far, farBetween, farWords } from "./far";
import { modeOf, TRAVEL_MODES } from "./modes";
import {
  CALM,
  type Conditions,
  departsBy,
  reachedBy,
  spareAt,
  spareFor,
} from "./spare";

/** What the app can say about getting to a plan. Clock times are "HH:MM". */
export type PlanTiming = {
  /**
   * The journey in minutes: what the traveller locked in, or else the road
   * estimate, without traffic.
   */
  travelMinutes: number;
  /** True for a walk, which is guessed from the distance. */
  guess: boolean;
  /** How far it is. Not there unless both ends are on the map. */
  far?: Far | null;
  /**
   * Minutes left over on top of the journey. Null when only the time to
   * leave is known, so that how it splits up isn't.
   */
  spareMinutes: number | null;
  /** What they are catching, when the plan is a train, a flight or the like. */
  departs: TravelMode | null;
  /** Where the journey starts: the plan before, or where you are staying. */
  from: string;
  /** The id of that plan, or "home". */
  fromId?: string;
  /**
   * When to set off: the time the traveller locked in, or else early enough
   * to arrive with the time to spare. Null when only a timetable can say.
   */
  leaveBy: string | null;
  /**
   * When to start getting ready, for a plan with an outfit picked. Null when
   * the traveller has a "Get ready" of their own before it.
   */
  getReadyBy: string | null;
  /** True when that is a change of outfit and not the day's first getting ready. */
  changing: boolean;
  /** How the plan is reached. */
  mode: TravelMode;
  /** True when the journey or the leave time was locked in, not estimated. */
  locked: boolean;
};

/** Swapping one outfit for another takes this long, or less if getting ready does. */
const CHANGE_MINUTES = 15;
/** With this long between two plans, people go back to where they are staying. */
const LONG_GAP = 180;
/** A longer drive than this within a day is more likely a wrong pin than a plan. */
const LONGEST_DRIVE = 240;
/** The drive from home is the trip itself, so it may take most of a day. */
const LONGEST_FROM_HOME = 720;

type Located = Activity & Point;
/** Where a journey starts: a plan, a stay, or home. */
type Origin = Pick<Activity, "id" | "title" | "category"> & Point;

const HOME = { id: "home", title: "home", category: "activity" } as const;

const isLocated = (activity: Activity): activity is Located =>
  activity.lat !== null && activity.lon !== null;

const isHappening = (activity: Activity) =>
  activity.status !== "idea" && activity.status !== "skipped";

/**
 * Whether two plans are for different people. Nobody goes from the one to the
 * other, so neither says when to set off for the next.
 */
export type Apart = (one: Activity, other: Activity) => boolean;
const NOBODY_APART: Apart = () => false;

/** A point as the key drives are kept under: about ten metres of precision. */
export function pointKey(point: Point): string {
  return `${point.lat.toFixed(4)},${point.lon.toFixed(4)}`;
}

export function legKey(origin: string, destination: string): string {
  return `${origin}>${destination}`;
}

function toMinutes(clock: string): number {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
}

function toClock(minutes: number): string | null {
  if (minutes < 0) return null;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** A train that says where it arrives. Its point is where it leaves from. */
const leavesItsPoint = (plan: Activity) =>
  plan.arrives_at !== null && departsBy(plan) !== null;

/**
 * Where each plan is reached from: the timed plan shortly before it that
 * day, or else the place the travellers woke up. `usable` says which plans
 * can serve as either end. A plan that only other people go to is never
 * where somebody comes from. With `onMap` their points are what counts, and
 * nothing is said about a journey that starts where a train arrived.
 */
function reachedFrom<Usable extends Activity>(
  activities: Activity[],
  usable: (activity: Activity) => activity is Usable,
  apart: Apart,
  onMap = false,
): Map<string, Usable> {
  const stays: Activity[] = staysIn(activities);
  const found = new Map<string, Usable>();
  for (const day of new Set(activities.map((activity) => activity.day))) {
    const plans = activities.filter((a) => a.day === day).sort(byTime);
    const nights = stays.filter(
      (stay) => stay.day < day && day <= (stay.end_day as string),
    );
    plans.forEach((plan, index) => {
      if (!usable(plan)) return;
      const wokeUpAt = nights
        .filter((stay) => !apart(plan, stay))
        .findLast(usable);
      const earlier = plans
        .slice(0, index)
        .filter((other) => isHappening(other) && !apart(plan, other));
      if (isReturn(plan)) {
        // The way back starts wherever the day's last plan was, however
        // long ago that began, and never from the stay it is heading to.
        const last = earlier
          .filter(
            (other) =>
              other.category !== "lodging" &&
              !isReturn(other) &&
              !isTimeIn(other),
          )
          .at(-1);
        if (last && usable(last) && !(onMap && leavesItsPoint(last))) {
          found.set(plan.id, last);
        }
        return;
      }
      // A plan with no time could come at any point in the day, and one
      // hours after the last is not reached from it. Either way the only
      // honest starting point is the stay; with no stay, say nothing.
      const before = plan.start_time
        ? earlier
            // A way back needs no time to say where they are after it.
            .filter((other) => other.start_time || isReturn(other))
            .findLast(usable)
        : undefined;
      const rode = onMap ? earlier.findLast(leavesItsPoint) : undefined;
      const since = before?.end_time ?? before?.start_time;
      const soonAfter =
        plan.start_time && since
          ? toMinutes(plan.start_time) - toMinutes(since) <= LONG_GAP
          : before !== undefined && isReturn(before);
      // On arrival day the stay only counts once they have checked in.
      const checkedInto = stays
        .filter(
          (stay) =>
            stay.day === day &&
            !apart(plan, stay) &&
            stay.start_time !== null &&
            plan.start_time !== null &&
            stay.start_time <= plan.start_time,
        )
        .find(usable);
      const origin = before && soonAfter ? before : (checkedInto ?? wokeUpAt);
      if (!origin || origin.id === plan.id) return;
      // Since the train they are somewhere the map doesn't know, until they
      // have been at a plan that it does.
      if (rode && (origin.day < day || byTime(origin, rode) <= 0)) return;
      found.set(plan.id, origin);
    });
  }
  return found;
}

/**
 * True for a plan that is the journey itself, made at the traveller's own
 * pace: "Drive to the coast" at ten sets off at ten. Its place, if it has
 * one, is where it ends, so there is no journey to it. A train is different:
 * its place is the station, which has to be reached first. "Drive home" from
 * nine to one is one too: it says itself when they set off and arrive. "Arrive
 * in Dorset" at three is not: it sets off long before three.
 */
export function isTheJourney(activity: Activity): boolean {
  const mode = modeOf(activity);
  return (
    activity.category === "travel" &&
    activity.start_time !== null &&
    (!isReturn(activity) ||
      (activity.goes_to === "home" && activity.end_time !== null)) &&
    !isArrival(activity) &&
    mode !== null &&
    TRAVEL_MODES[mode].ownPace
  );
}

/**
 * The plan the travellers leave home for: the trip's first with a time that
 * is somewhere to go. Often that is checking in, or the train there. People
 * who travel separately each have a first of their own.
 */
function firstsOutOfHome(activities: Activity[], apart: Apart): Activity[] {
  return activities
    .filter(
      (activity) =>
        isHappening(activity) &&
        hourOf(activity) !== null &&
        !isTimeIn(activity) &&
        !isReturn(activity) &&
        !isTheJourney(activity),
    )
    .sort(
      (a, b) =>
        a.day.localeCompare(b.day) ||
        byTime(
          { ...a, start_time: hourOf(a) },
          { ...b, start_time: hourOf(b) },
        ),
    )
    .filter((plan, index, sorted) =>
      sorted.slice(0, index).every((other) => apart(plan, other)),
    );
}

/**
 * Where each plan is reached from, for the plans whose journey can be
 * measured: both ends have been found on the map, at different points. With
 * a home on the map, the trip's first plan is reached from there.
 */
export function origins(
  activities: Activity[],
  home: Point | null = null,
  apart: Apart = NOBODY_APART,
): Map<string, Origin> {
  const found = new Map<string, Origin>(
    reachedFrom(activities, isLocated, apart, true),
  );
  for (const first of home ? firstsOutOfHome(activities, apart) : []) {
    if (home && isLocated(first) && !found.has(first.id)) {
      found.set(first.id, { ...HOME, ...home });
    }
  }
  for (const [planId, origin] of found) {
    const plan = activities.find((activity) => activity.id === planId);
    if (plan && isLocated(plan) && pointKey(origin) === pointKey(plan)) {
      found.delete(planId);
    }
  }
  return found;
}

/** Whether the app's road estimate says anything about reaching this plan. */
function goesByRoad(plan: Activity, tripMode: TravelMode): boolean {
  return TRAVEL_MODES[reachedBy(plan, tripMode)].byRoad;
}

/**
 * Every drive the plans call for, as origin and destination keys. A plan
 * reached by train or on foot calls for none. One whose journey time the
 * traveller has locked in does: the road also says how far it is.
 */
export function drivesNeeded(
  activities: Activity[],
  tripMode: TravelMode = "drive",
  home: Point | null = null,
  apart: Apart = NOBODY_APART,
): { origin: string; destination: string }[] {
  const byId = new Map(activities.map((activity) => [activity.id, activity]));
  const drives = new Map<string, { origin: string; destination: string }>();
  for (const [planId, from] of origins(activities, home, apart)) {
    const plan = byId.get(planId) as Located;
    if (!goesByRoad(plan, tripMode)) continue;
    // A drive is its own journey. The road only says when it gets in, which
    // is worth asking when nobody has said.
    const isSaid = plan.end_time !== null || plan.travel_minutes !== null;
    if (isTheJourney(plan) && isSaid) continue;
    const origin = pointKey(from);
    const destination = pointKey(plan);
    drives.set(legKey(origin, destination), { origin, destination });
  }
  return [...drives.values()];
}

/**
 * Works back from each plan's start: the journey there, when to leave, and,
 * for a plan someone has picked an outfit for, when to start getting ready.
 *
 * What the traveller locked in always wins: a journey time, a time to leave,
 * or both. Without those, a plan reached by road gets the road estimate, and
 * a "leave by" too when it is reached at the traveller's own pace (a car or
 * a ride, not a shuttle that runs to a timetable). Plans the app knows
 * nothing about are left out, and so is a plan that is the drive itself.
 *
 * On top of the journey comes time to spare that suits how they go, unless
 * the traveller has picked how much. See `spare.ts`.
 */
export function planTimings(
  activities: Activity[],
  /** Minutes by `legKey`. */
  drives: Map<string, number>,
  getReadyMinutes: number,
  /** The outfits picked for each plan, by the plan's id. */
  outfits: Map<string, ReadonlySet<string>>,
  /** The usual way of getting around on this trip. */
  tripMode: TravelMode = "drive",
  /** Where the travellers live, once it has been found on the map. */
  home: Point | null = null,
  /** Snow, and flights abroad. */
  conditions: Conditions = CALM,
  /** Which plans are for different people. */
  apart: Apart = NOBODY_APART,
  /** How long the roads are, in meters, by `legKey`. */
  roads: ReadonlyMap<string, number> = new Map(),
): Map<string, PlanTiming> {
  const timings = new Map<string, PlanTiming>();
  const measured = origins(activities, home, apart);
  const firsts = home ? firstsOutOfHome(activities, apart) : [];
  // Waking up or getting ready happens where they already are, so it is
  // never named as where a journey starts.
  const named = reachedFrom(
    activities,
    (plan): plan is Activity => !isTimeIn(plan),
    apart,
  );
  for (const plan of activities) {
    const mode = reachedBy(plan, tripMode);
    const start = plan.start_time ? toMinutes(plan.start_time) : null;
    const hour = hourOf(plan);
    const due = hour ? toMinutes(hour) : null;
    const lockedLeave =
      plan.leave_at && (due === null || toMinutes(plan.leave_at) <= due)
        ? toMinutes(plan.leave_at)
        : null;
    // It leaves when it starts, and its own row says when it arrives.
    if (isTheJourney(plan) && lockedLeave === null) continue;
    // Being at the station when the train gets in is no way to catch it.
    if (isArrival(plan) && departsBy(plan) && lockedLeave === null) continue;
    const origin = measured.get(plan.id);
    const road =
      origin && isLocated(plan) && goesByRoad(plan, tripMode)
        ? drives.get(legKey(pointKey(origin), pointKey(plan)))
        : undefined;
    const longest = origin?.id === HOME.id ? LONGEST_FROM_HOME : LONGEST_DRIVE;
    const walk =
      mode === "walk" && origin && isLocated(plan)
        ? guessWalk(origin, plan)
        : null;
    const estimate =
      walk ?? (road !== undefined && road <= longest ? road : undefined);
    // Leaving at 8:40 for something at 9:15 is a 35 minute journey.
    const doorToDoor =
      lockedLeave !== null && due !== null ? due - lockedLeave : undefined;
    const travelMinutes = plan.travel_minutes ?? doorToDoor ?? estimate;
    if (travelMinutes === undefined) continue;

    const locked = plan.travel_minutes !== null || lockedLeave !== null;
    const spare = spareFor(plan, tripMode, conditions);
    // With the time to leave locked in, what is left over follows from it.
    const left =
      lockedLeave === null
        ? spare
        : plan.travel_minutes !== null && start !== null
          ? start - lockedLeave - plan.travel_minutes
          : null;
    // Rounded down to five minutes: "leave by 6:35" reads better than 6:37.
    const worksBack = locked || TRAVEL_MODES[mode].ownPace;
    const leave =
      lockedLeave ??
      (start !== null && worksBack
        ? Math.floor((start - travelMinutes - spare) / 5) * 5
        : null);
    // Somebody else's getting ready says nothing about when to start on this.
    const theirs = activities.filter((other) => !apart(plan, other));
    const ready =
      leave === null || ownGetReady(plan, theirs)
        ? 0
        : readyMinutes(plan, theirs, outfits, getReadyMinutes);
    const from =
      origin ??
      named.get(plan.id) ??
      (firsts.includes(plan) ? HOME : undefined);
    timings.set(plan.id, {
      travelMinutes,
      guess: !locked && walk !== null,
      far:
        origin && isLocated(plan)
          ? farBetween(
              origin,
              plan,
              mode,
              roads.get(legKey(pointKey(origin), pointKey(plan))),
            )
          : null,
      spareMinutes: left !== null && left >= 0 ? left : null,
      departs: departsBy(plan),
      from: from ? nameOf(from, activities) : "where you are",
      fromId: from?.id,
      leaveBy: leave === null ? null : toClock(leave),
      getReadyBy: leave !== null && ready > 0 ? toClock(leave - ready) : null,
      changing: ready > 0 && ready < getReadyMinutes,
      mode,
      locked,
    });
  }
  return timings;
}

/**
 * What the start of a journey is called. Whatever happens where they are
 * staying is named by that stay: "from Pine Lodge", and never "from Ride back
 * to the lodge" or "from Breakfast".
 */
function nameOf(from: Pick<Origin, "id" | "title">, plans: Activity[]): string {
  const plan = plans.find(({ id }) => id === from.id);
  if (!plan) return from.title;
  const stays = staysIn(plans);
  const stay =
    plan.category === "lodging"
      ? plan
      : plan.goes_to === "stay"
        ? stayAt(stays, plan.day, overAt(plan))
        : isLocated(plan) &&
          stays.find(
            (one) =>
              one.day <= plan.day &&
              plan.day <= one.end_day &&
              isLocated(one) &&
              pointKey(one) === pointKey(plan),
          );
  if (stay) return stayName(stay.title);
  if (plan.goes_to === "home") return HOME.title;
  if (isReturn(plan)) return returnsTo(plan.title);
  // A ride is over where it got to: "from Harbor Rink", not "from Ride to it".
  const mode = plan.category === "travel" ? modeOf(plan) : null;
  if (!mode) return plan.title;
  const end = TRAVEL_MODES[mode].ownPace ? plan.location : plan.arrives_at;
  return (end && placeName(end)) || plan.title;
}

/**
 * The "Get ready" the traveller has put in the day themselves for this plan:
 * the last one before it, with nothing else to be at in between. Their time
 * stands, so the app does not work out one of its own beside it.
 */
export function ownGetReady(
  plan: Activity,
  activities: Activity[],
): Activity | undefined {
  const start = plan.start_time;
  if (!start || isTimeIn(plan)) return undefined;
  const before = activities
    .filter(
      (other) =>
        other.id !== plan.id &&
        other.day === plan.day &&
        isHappening(other) &&
        other.category !== "lodging" &&
        other.start_time !== null &&
        other.start_time <= start,
    )
    .sort(byTime);
  const lastElsewhere = before.findLastIndex((other) => !isTimeIn(other));
  return before.slice(lastElsewhere + 1).findLast(isGettingReady);
}

/**
 * How long to allow before leaving for a plan with an outfit: the whole
 * getting ready for the first dressed plan of the day, a quick change when
 * the outfit differs from the one already on, and nothing when it is the same.
 */
function readyMinutes(
  plan: Activity,
  activities: Activity[],
  outfits: Map<string, ReadonlySet<string>>,
  getReadyMinutes: number,
): number {
  const wearing = outfits.get(plan.id);
  if (!wearing?.size || !plan.start_time) return 0;
  const dressedEarlier = activities
    .filter(
      (other) =>
        other.day === plan.day &&
        isHappening(other) &&
        other.start_time !== null &&
        other.start_time < (plan.start_time as string) &&
        outfits.get(other.id)?.size,
    )
    .sort(byTime)
    .at(-1);
  if (!dressedEarlier) return getReadyMinutes;
  const alreadyOn = outfits.get(dressedEarlier.id) as ReadonlySet<string>;
  const same =
    alreadyOn.size === wearing.size &&
    [...wearing].every((outfit) => alreadyOn.has(outfit));
  return same ? 0 : Math.min(CHANGE_MINUTES, getReadyMinutes);
}

/** "18 min" or "1 hr 5 min". */
export function formatDrive(minutes: number): string {
  if (minutes < 60) return `${Math.max(minutes, 1)} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} hr${rest ? ` ${rest} min` : ""}`;
}

/**
 * How it is from one place to another: "19 miles, 35 min by shuttle". What
 * was worked out from the map is said once to be "about" that.
 */
export function wayWords({
  far,
  minutes,
  guess,
  mode,
}: {
  far?: Far | null;
  minutes: number | null;
  guess: boolean;
  mode: TravelMode;
}): string | null {
  const miles = farWords(far);
  if (minutes === null) return miles;
  const time = `${formatDrive(minutes)} ${TRAVEL_MODES[mode].by}`;
  const about = guess && !(miles && far?.guess) ? "about " : "";
  return `${miles ? `${miles}, ` : ""}${about}${time}`;
}

/**
 * "12 min drive + 10 min to spare", "25 min drive + 2 hr at the airport". With
 * `from`, where it starts comes after the journey.
 */
export function journeyWords(
  {
    travelMinutes,
    guess,
    mode,
    spareMinutes,
    departs,
  }: Pick<
    PlanTiming,
    "travelMinutes" | "guess" | "mode" | "spareMinutes" | "departs"
  >,
  from?: string,
): string {
  const journey = `${guess ? "about " : ""}${formatDrive(travelMinutes)} ${TRAVEL_MODES[mode].by}`;
  const spare = spareMinutes
    ? ` + ${formatDrive(spareMinutes)} ${spareAt(departs)}`
    : "";
  return `${journey}${from ? ` from ${from}` : ""}${spare}`;
}
