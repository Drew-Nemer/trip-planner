/**
 * How much time to leave to spare on the way to a plan. It depends on how
 * they go and on what is waiting: a few minutes for a walk to dinner, half an
 * hour at the station, two hours at the airport. What the traveller picked
 * for a plan always wins over what is worked out here.
 */
import { isReturn } from "@/features/itinerary/kinds";
import type { Activity, TravelMode } from "@/lib/database.types";
import { modeOf, TRAVEL_MODES } from "./modes";

/** What is known about a trip that changes how much time to leave. */
export type Conditions = {
  /** Days with snow or ice in the forecast. */
  snowyDays: ReadonlySet<string>;
  /** The ids of the flights that go to another country. */
  abroad: ReadonlySet<string>;
};

export const CALM: Conditions = { snowyDays: new Set(), abroad: new Set() };

/** Snow slows down a car, whatever it is on its way to. */
const SNOW_EXTRA = 10;
const FLIGHT_ABROAD = 180;
/** The next one comes in a few minutes, so nobody waits half an hour for it. */
const CITY_RIDE = /\b(?:subway|metro|tram|underground|streetcar|light rail)\b/i;
const CITY_WAIT = 5;

type Reached = Pick<Activity, "id" | "title" | "category" | "day"> &
  Pick<Activity, "travel_mode" | "spare_minutes">;

/**
 * What a plan leaves by, when it is a train, a flight or anything else that
 * goes without you. Its place is where it leaves from.
 */
export function departsBy(
  plan: Pick<Activity, "title" | "category" | "travel_mode">,
): TravelMode | null {
  if (plan.category !== "travel" || isReturn(plan)) return null;
  const mode = modeOf(plan);
  return mode && !TRAVEL_MODES[mode].ownPace ? mode : null;
}

/**
 * How the travellers get to a plan. A train is reached the usual way, by car
 * or on foot: the train itself comes after that.
 */
export function reachedBy(
  plan: Pick<Activity, "title" | "category" | "travel_mode">,
  tripMode: TravelMode,
): TravelMode {
  return departsBy(plan) ? tripMode : (plan.travel_mode ?? tripMode);
}

/**
 * The way of going to ask the map for. A walk of unknown length may cross the
 * country, so there the map picks.
 */
export const onMap = (
  mode: TravelMode,
  minutes: number | null | undefined,
): TravelMode | undefined => (mode === "walk" && !minutes ? undefined : mode);

/** Whether snow or ice slows the way to a plan down. */
export function slowedBySnow(
  plan: Reached,
  tripMode: TravelMode,
  { snowyDays }: Conditions,
): boolean {
  const { byRoad, ownPace } = TRAVEL_MODES[reachedBy(plan, tripMode)];
  return byRoad && ownPace && !isReturn(plan) && snowyDays.has(plan.day);
}

/** The time to spare that suits a plan when nobody has picked another. */
export function usualSpare(
  plan: Reached,
  tripMode: TravelMode,
  conditions: Conditions = CALM,
): number {
  // Nobody is late for their own hotel room.
  if (isReturn(plan)) return 0;
  const { spare } = TRAVEL_MODES[reachedBy(plan, tripMode)];
  const snow = slowedBySnow(plan, tripMode, conditions) ? SNOW_EXTRA : 0;
  const departs = departsBy(plan);
  if (!departs) return spare + snow;
  if (CITY_RIDE.test(plan.title)) return CITY_WAIT + snow;
  const wait =
    departs === "plane" && conditions.abroad.has(plan.id)
      ? FLIGHT_ABROAD
      : TRAVEL_MODES[departs].wait;
  return wait + snow;
}

export function spareFor(
  plan: Reached,
  tripMode: TravelMode,
  conditions: Conditions = CALM,
): number {
  // Loose on purpose: a database without the column yet leaves it out.
  return plan.spare_minutes ?? usualSpare(plan, tripMode, conditions);
}

/** Where the spare time is spent: "to spare", or "at the airport". */
export function spareAt(departs: TravelMode | null): string {
  return departs ? TRAVEL_MODES[departs].waitAt : "to spare";
}

/** What the app knows about reaching a plan before anyone says more. */
export type Reaching = {
  /** What they are catching, if it is a train, a flight or the like. */
  departs: TravelMode | null;
  /** The time to spare the app would pick, or null when none is called for. */
  usualSpare: number | null;
  /** True when that includes extra time for snow or ice on the road. */
  snow: boolean;
};
