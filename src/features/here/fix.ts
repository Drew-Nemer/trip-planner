import { DETOUR, guessDrive, pointOf } from "@/features/travel/between";
import { guessWalk, kilometres, type Point } from "@/features/travel/distance";
import { TRAVEL_MODES } from "@/features/travel/modes";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";

/**
 * Where this phone is. It is held in memory while the app is open and only
 * ever compared with the places in the plans, here on the phone. Never store
 * it, log it, or put it in anything that is sent.
 */
export type Fix = Point & {
  /** How far off it may be, in metres. */
  accuracy: number;
  /** Too fast to be on foot. */
  moving: boolean;
};

/** Faster than anyone walks, in metres a second. */
const DRIVES = 4;
/** This close to its pin, in metres, they are at a place. */
const NEAR = 200;
/** A position this vague says nothing about which building they are in. */
const TOO_VAGUE = 250;
/** From here on they have left a place behind them. */
const AWAY = 1000;
/** Less than this is no news. */
const STEP = 40;

export const fixOf = ({
  latitude,
  longitude,
  accuracy,
  speed,
}: Pick<
  GeolocationCoordinates,
  "latitude" | "longitude" | "accuracy" | "speed"
>): Fix => ({
  lat: latitude,
  lon: longitude,
  accuracy,
  moving: speed !== null && speed > DRIVES,
});

const metres = (a: Point, b: Point) => kilometres(a, b) * 1000;

/** Whether a new position says anything the last one didn't. */
export const isNews = (before: Fix | null, next: Fix) =>
  !before ||
  before.moving !== next.moving ||
  next.accuracy < before.accuracy / 2 ||
  metres(before, next) >= STEP;

/** At a place, and not driving past it. */
export const isAt = (here: Fix, place: Point) =>
  !here.moving &&
  here.accuracy <= TOO_VAGUE &&
  metres(here, place) <= NEAR + Math.min(here.accuracy, NEAR / 2);

export const isAway = (here: Fix, place: Point) =>
  metres(here, place) - here.accuracy >= AWAY;

/**
 * Where a plan is on the map. A pin that only stands for the whole town says
 * nothing about being there.
 */
export function pinOf(
  plan: Pick<Activity, "lat" | "lon" | "located_as">,
  town?: string,
): Point | null {
  const name = (words?: string | null) =>
    words?.split(",")[0].trim().toLowerCase();
  return town && name(plan.located_as) === name(town) ? null : pointOf(plan);
}

/** Without a journey to measure by, a guess is only good for a short way. */
const SHORT_WAY = 40;

/**
 * The minutes still to go from here to a plan. The journey the app looked up
 * is the best measure: from about where that starts it takes as long, and from
 * half way half as long. Otherwise the distance has to do. Null when it can't
 * be said, such as for a shuttle that keeps its own times.
 */
export function minutesLeft(
  here: Fix,
  to: Point,
  { mode, travelMinutes }: Pick<PlanTiming, "mode" | "travelMinutes">,
  /** Where that journey starts, if it is on the map. */
  from: Point | null,
): number | null {
  if (!TRAVEL_MODES[mode].ownPace) return null;
  const left = kilometres(here, to);
  const whole = from ? kilometres(from, to) : 0;
  if (whole >= 0.5 && left <= whole * DETOUR) {
    return Math.round((travelMinutes * left) / whole);
  }
  if (!from && left > SHORT_WAY) return null;
  return (mode === "walk" ? guessWalk(here, to) : null) ?? guessDrive(here, to);
}
