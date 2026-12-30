import { stayName } from "@/features/itinerary/days";
import { isReturn, isTimeIn } from "@/features/itinerary/kinds";
import { checkLeaving, type Tick } from "@/features/leaving/check";
import { type Leaving, leavingsOf } from "@/features/leaving/leavings";
import { walksOutIn } from "@/features/leaving/worn";
import { firstOf } from "@/features/now/where";
import { type OutfitView, shownPieces } from "@/features/outfits/queries";
import { hourOf } from "@/features/travel/arrival";
import { isTheJourney, type PlanTiming } from "@/features/travel/timing";
import { ownDays } from "@/features/who-goes/own-day";
import type {
  Activity,
  PackingItem,
  Person,
  ReminderKind,
  Stop,
  Trip,
} from "@/lib/database.types";
import { addDays } from "@/lib/dates";
import {
  arrivalOf,
  driveText,
  eveningWords,
  type First,
  journeyText,
  leaveTitle,
  readyText,
  readyTitle,
} from "./wording";
import { momentOf } from "./zone";

export type Composed = {
  activity_id: string;
  kind: ReminderKind;
  send_at: Date;
  /** After this it is not sent at all. */
  useless_after: Date;
  title: string;
  body: string;
  /** The page a tap opens, inside the household. */
  path: string;
};

/** A trip as it stands, with all that a reminder speaks of. */
export type TripFacts = {
  trip: Pick<Trip, "id" | "start_date" | "end_date">;
  plans: Activity[];
  stops: Stop[];
  timings: ReadonlyMap<string, PlanTiming>;
  people: Pick<Person, "id" | "name">[];
  looks: OutfitView[];
  items: PackingItem[];
  ticks: Tick[];
  /** Whose clock to read a day's times by, or null when nobody knows. */
  zoneOf: (day: string, atHome: boolean) => string | null;
};

/** Time to find a coat before the time to leave, or to finish something. */
const AHEAD_MIN = 10;
/** Past the time to leave, a word about it still helps for this long. */
const LEAVE_GRACE_MIN = 5;
const READY_GRACE_MIN = 10;
const EVENING = "20:00";
const EVENING_LASTS_MIN = 150;
/** The database keeps no longer text than this, and no phone shows it. */
const BODY_LENGTH = 300;

const plus = (at: Date, minutes: number) =>
  new Date(at.getTime() + minutes * 60_000);

type FirstPlan = First & { plan: Activity };

/** A plan with the time to set off for it. */
type Outing = FirstPlan & { leaveBy: string; zone: string };

/** A drive without an end is taken to last at least this long. */
const ON_THE_ROAD_MIN = 180;

/**
 * Whether they are still on the road, or come straight from it, when it would
 * be time to leave for a plan. A hotel is where a drive or a train ride ends,
 * so nobody has to be told to leave for it. A time to leave that someone set
 * themselves always counts.
 */
function isOnTheWay(plan: Activity, ride: Activity, leaveBy: string): boolean {
  if (plan.leave_at) return false;
  if (plan.category === "lodging") return true;
  const start = hourOf(ride) ?? leaveBy;
  const arrival =
    arrivalOf(ride) ??
    arrivalOf({ ...ride, travel_minutes: ON_THE_ROAD_MIN }) ??
    start;
  // An end before the start is after midnight.
  return arrival < start || arrival > leaveBy;
}

/**
 * What to remind one person of, from the same times and ticks their screens
 * show, or everyone when nobody has said whose phone it is. A plan with no
 * time to leave by gets nothing, and neither does an idea, or a plan that is
 * skipped or done.
 */
export function composeReminders(
  facts: TripFacts,
  who: string | null,
): Composed[] {
  const { trip, people, looks, timings, zoneOf } = facts;
  const goes = ownDays({ people, looks, plans: facts.plans });
  const plans = facts.plans.filter((plan) => goes(who, plan));
  const isTheirs = ({ person_id }: { person_id: string | null }) =>
    !who || !person_id || person_id === who;
  const worn = looks.filter(
    (look) => isTheirs(look) && shownPieces(look).length > 0,
  );

  const isGoing = ({ status }: Activity) =>
    status === "planned" || status === "booked";
  const outings: Outing[] = plans
    .flatMap((plan) => {
      if (!isGoing(plan)) return [];
      const timing = timings.get(plan.id) ?? null;
      // "Drive to the coast" at ten sets off at ten.
      const isJourney = !timing && isTheJourney(plan);
      const leaveBy =
        timing?.leaveBy ?? (isJourney && plan.start_time?.slice(0, 5));
      if (!leaveBy) return [];
      const ride = plans.findLast(
        (other) =>
          other.category === "travel" &&
          other.day === plan.day &&
          other.title === timing?.from &&
          other.id !== plan.id &&
          !isReturn(other),
      );
      if (ride && isOnTheWay(plan, ride, leaveBy)) return [];
      const fromHome = timing
        ? timing.from === "home"
        : plan.day <= trip.start_date &&
          firstOf(plan.day, plans, timings)?.plan.id === plan.id;
      const zone = zoneOf(plan.day, fromHome);
      if (!zone) return [];
      // "5 min drive from Drive to the coast" is no place to come from.
      const known =
        timing && ride ? { ...timing, from: "where you are" } : timing;
      return [{ plan, timing: known, leaveBy, zone }];
    })
    .sort(
      (a, b) =>
        a.plan.day.localeCompare(b.plan.day) ||
        a.leaveBy.localeCompare(b.leaveBy),
    );
  const onTheDay = outings.flatMap((outing) => {
    const look = worn.find((one) =>
      one.plans.some(({ id }) => id === outing.plan.id),
    );
    return [leave(trip.id, outing), look && getReady(trip.id, outing, look)];
  });

  const leavings = leavingsOf(trip, plans, facts.stops, timings);
  const days = new Set([
    ...outings.map(({ plan }) => plan.day),
    ...plans.filter(isGoing).map(({ day }) => day),
    ...leavings.map(({ day }) => day),
  ]);
  const evenings = [...days].map((day) => {
    const leaving = leavings.find((one) => one.day === day) ?? null;
    // The evening before speaks only of the first thing of the day. When that
    // starts at the next hotel, it doesn't say when to be out of this one.
    const first = firstThing(day, plans, timings, outings);
    const fromNext =
      leaving && plans.some((stay) => isNextStay(stay, day, first));
    return evening({
      trip,
      day,
      plans,
      first: fromNext ? null : first,
      leaving,
      toPack: leaving
        ? toPack(leaving, trip, facts.items.filter(isTheirs), facts.ticks, worn)
        : [],
      zoneOf,
    });
  });
  return [...onTheDay, ...evenings].filter((one) => one != null);
}

/** The first thing to be at on a day, whether or not the way there is known. */
function firstThing(
  day: string,
  plans: Activity[],
  timings: TripFacts["timings"],
  outings: Outing[],
): FirstPlan | null {
  // The check-out has words of its own.
  const others = plans.filter(
    ({ category, end_day }) => category !== "lodging" || end_day !== day,
  );
  const plan = firstOf(day, others, timings)?.plan;
  if (!plan) return outings.find((outing) => outing.plan.day === day) ?? null;
  const outing = outings.find((one) => one.plan.id === plan.id);
  if (outing) return outing;
  return isTimeIn(plan) || isReturn(plan)
    ? null
    : { plan, timing: null, leaveBy: null };
}

const isNextStay = (stay: Activity, day: string, first: First | null) =>
  stay.category === "lodging" &&
  stay.day <= day &&
  stay.end_day !== null &&
  stay.end_day > day &&
  stayName(stay.title) === first?.timing?.from;

function leave(
  tripId: string,
  { plan, timing, leaveBy, zone }: Outing,
): Composed | null {
  const at = momentOf(plan.day, leaveBy, zone);
  return (
    at && {
      activity_id: plan.id,
      kind: "leave",
      send_at: plus(at, -AHEAD_MIN),
      useless_after: plus(at, LEAVE_GRACE_MIN),
      title: leaveTitle(plan, leaveBy, !timing),
      body: (timing ? journeyText(plan, timing) : driveText(plan)).slice(
        0,
        BODY_LENGTH,
      ),
      // The plan itself, for its address and its way there.
      path: `/t/${tripId}?day=${plan.day}#plan-${plan.id}`,
    }
  );
}

function getReady(
  tripId: string,
  { plan, timing, leaveBy, zone }: Outing,
  look: OutfitView,
): Composed | null {
  if (!timing?.getReadyBy) return null;
  const { getReadyBy, changing } = timing;
  const at = momentOf(plan.day, getReadyBy, zone);
  if (!at) return null;
  return {
    activity_id: plan.id,
    kind: "ready",
    send_at: plus(at, -AHEAD_MIN),
    useless_after: plus(at, READY_GRACE_MIN),
    title: readyTitle(plan, getReadyBy, changing),
    body: readyText(look, leaveBy).slice(0, BODY_LENGTH),
    path: `/t/${tripId}/outfits?look=${look.id}`,
  };
}

function evening({
  trip,
  day,
  plans,
  first,
  leaving,
  toPack,
  zoneOf,
}: {
  trip: TripFacts["trip"];
  day: string;
  plans: Activity[];
  first: FirstPlan | null;
  leaving: Leaving | null;
  toPack: string[];
  zoneOf: TripFacts["zoneOf"];
}): Composed | null {
  if (!first && !leaving) return null;
  // It hangs on a plan of that day, so that it goes when the plan does.
  const about =
    first?.plan.id ??
    leaving?.ride?.id ??
    plans.find((plan) => plan.end_day === day || plan.day === day)?.id;
  const before = addDays(day, -1);
  // By the clock of the place where they still are that evening.
  const zone = zoneOf(before, before < trip.start_date);
  const at = zone && momentOf(before, EVENING, zone);
  if (!about || !at) return null;
  const { title, body } = eveningWords({ first, leaving, toPack });
  // The check for leaving a place is for when there is something left to do.
  const opensCheck = leaving && (toPack.length > 0 || !first);
  return {
    activity_id: about,
    kind: "evening",
    send_at: at,
    useless_after: plus(at, EVENING_LASTS_MIN),
    title,
    body: body.slice(0, BODY_LENGTH),
    path: `/t/${trip.id}${opensCheck ? "/leaving" : ""}?day=${day}`,
  };
}

/** What can go in a bag the evening before, clothes for a plan first. */
function toPack(
  leaving: Leaving,
  trip: TripFacts["trip"],
  items: PackingItem[],
  ticks: Tick[],
  looks: OutfitView[],
): string[] {
  const { tonight } = checkLeaving({
    leaving,
    tripStart: trip.start_date,
    items,
    ticks,
    worn: new Set(
      walksOutIn(looks, leaving)
        .flatMap(shownPieces)
        .map(({ id }) => id),
    ),
  });
  const forLooks = new Set(
    looks
      .toSorted((a, b) =>
        (a.plans[0]?.day ?? "~").localeCompare(b.plans[0]?.day ?? "~"),
      )
      .flatMap((look) => shownPieces(look).map(({ id }) => id)),
  );
  const order = [...forLooks];
  const place = (id: string) => (forLooks.has(id) ? order.indexOf(id) : 1e6);
  return tonight
    .map(({ item }) => item)
    .toSorted((a, b) => place(a.id) - place(b.id))
    .map(({ name }) => name);
}
