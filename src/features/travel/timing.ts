import { byTime, stayName } from "@/features/itinerary/days";
import type { Activity } from "@/lib/database.types";

/** What the app can say about getting to a plan. Clock times are "HH:MM". */
export type PlanTiming = {
  /** The drive, without traffic. */
  travelMinutes: number;
  /** Where the drive starts: the plan before, or where you are staying. */
  from: string;
  /** When to set off to arrive a few minutes early. */
  leaveBy: string | null;
  /** When to start getting ready, for a plan with an outfit picked. */
  getReadyBy: string | null;
  /** True when that is a change of outfit and not the day's first getting ready. */
  changing: boolean;
};

/** Arriving this many minutes early is built into "leave by". */
const ARRIVE_EARLY = 5;
/** Swapping one outfit for another takes this long, or less if getting ready does. */
const CHANGE_MINUTES = 15;
/** With this long between two plans, people go back to where they are staying. */
const LONG_GAP = 180;
/** A longer drive than this within a day is more likely a wrong pin than a plan. */
const LONGEST_DRIVE = 240;

type Point = { lat: number; lon: number };
type Located = Activity & Point;

const isLocated = (activity: Activity): activity is Located =>
  activity.lat !== null && activity.lon !== null;

const isHappening = (activity: Activity) =>
  activity.status !== "idea" && activity.status !== "skipped";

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

/**
 * Where each plan is reached from: the timed plan shortly before it that
 * day, or else the place the travellers woke up.
 * Only plans that have been found on the map have an origin.
 */
export function origins(activities: Activity[]): Map<string, Located> {
  const stays = activities.filter(
    (activity) => activity.category === "lodging" && activity.end_day,
  );
  const found = new Map<string, Located>();
  for (const day of new Set(activities.map((activity) => activity.day))) {
    const plans = activities.filter((a) => a.day === day).sort(byTime);
    const wokeUpAt = stays
      .filter((stay) => stay.day < day && day <= (stay.end_day as string))
      .find(isLocated);
    plans.forEach((plan, index) => {
      if (!isLocated(plan)) return;
      // A plan with no time could come at any point in the day, and one
      // hours after the last is not reached from it. Either way the only
      // honest starting point is the stay; with no stay, say nothing.
      const before = plan.start_time
        ? plans
            .slice(0, index)
            .filter((other) => isHappening(other) && other.start_time)
            .findLast(isLocated)
        : undefined;
      const since = before?.end_time ?? before?.start_time;
      const soonAfter =
        plan.start_time && since
          ? toMinutes(plan.start_time) - toMinutes(since) <= LONG_GAP
          : false;
      // On arrival day the stay only counts once they have checked in.
      const checkedInto = stays
        .filter(
          (stay) =>
            stay.day === day &&
            stay.start_time !== null &&
            plan.start_time !== null &&
            stay.start_time <= plan.start_time,
        )
        .find(isLocated);
      const origin = before && soonAfter ? before : (checkedInto ?? wokeUpAt);
      if (!origin || origin.id === plan.id) return;
      if (pointKey(origin) === pointKey(plan)) return;
      found.set(plan.id, origin);
    });
  }
  return found;
}

/** Every drive the plans call for, as origin and destination keys. */
export function drivesNeeded(
  activities: Activity[],
): { origin: string; destination: string }[] {
  const byId = new Map(activities.map((activity) => [activity.id, activity]));
  const drives = new Map<string, { origin: string; destination: string }>();
  for (const [planId, from] of origins(activities)) {
    const origin = pointKey(from);
    const destination = pointKey(byId.get(planId) as Located);
    drives.set(legKey(origin, destination), { origin, destination });
  }
  return [...drives.values()];
}

/**
 * Works back from each plan's start: the drive there, when to leave, and,
 * for a plan someone has picked an outfit for, when to start getting ready.
 * Plans with no known drive are left out, so nothing is shown rather than a
 * guess.
 */
export function planTimings(
  activities: Activity[],
  /** Minutes by `legKey`. */
  drives: Map<string, number>,
  getReadyMinutes: number,
  /** The outfits picked for each plan, by the plan's id. */
  outfits: Map<string, ReadonlySet<string>>,
): Map<string, PlanTiming> {
  const timings = new Map<string, PlanTiming>();
  for (const [planId, origin] of origins(activities)) {
    const plan = activities.find((activity) => activity.id === planId);
    if (!plan || !isLocated(plan)) continue;
    const travelMinutes = drives.get(legKey(pointKey(origin), pointKey(plan)));
    if (travelMinutes === undefined || travelMinutes > LONGEST_DRIVE) continue;
    // Rounded down to five minutes: "leave by 6:35" reads better than 6:37.
    const leave = plan.start_time
      ? Math.floor(
          (toMinutes(plan.start_time) - travelMinutes - ARRIVE_EARLY) / 5,
        ) * 5
      : null;
    const ready =
      leave === null
        ? 0
        : readyMinutes(plan, activities, outfits, getReadyMinutes);
    timings.set(planId, {
      travelMinutes,
      from:
        origin.category === "lodging" ? stayName(origin.title) : origin.title,
      leaveBy: leave === null ? null : toClock(leave),
      getReadyBy: leave !== null && ready > 0 ? toClock(leave - ready) : null,
      changing: ready > 0 && ready < getReadyMinutes,
    });
  }
  return timings;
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
