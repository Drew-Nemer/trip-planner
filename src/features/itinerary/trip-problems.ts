/**
 * What can be wrong with a trip as a whole: a plan on a day they aren't there,
 * one in another town, one after they have set off for home, two places to
 * sleep on one night, a train nobody has booked. Distances are straight lines
 * on the map, so they are said as "about", and a plan that isn't on the map
 * yet is never called far away.
 */
import {
  aboutMiles,
  kilometres,
  type Point,
  pointOf,
} from "@/features/travel/between";
import { modeOf, TRAVEL_MODES } from "@/features/travel/modes";
import type { Activity, TravelMode, Trip } from "@/lib/database.types";
import {
  addDays,
  daysBetween,
  eachDay,
  formatShortDay,
  formatTime,
} from "@/lib/dates";
import { stayName } from "./days";
import { finding, type TripFinding } from "./finding";
import { goesHome } from "./fits";
import { open } from "./fixes";
import { isReturn, isTimeIn, planKind } from "./kinds";
import {
  DAY_MINUTES,
  endsBeforeItStarts,
  isFirm,
  isStay,
  slotOf,
  spanOf,
  toClock,
  toMinutes,
} from "./slots";

type Dates = Pick<Trip, "start_date" | "end_date">;

/** About an hour's drive: near enough to be where they are staying. */
const NEARBY_KM = 50;
/** Farther than a day out from where they sleep. */
const ANOTHER_TOWN_KM = 150;
/** On the way there or home, this much out of the way is a wrong place. */
const OUT_OF_THE_WAY_KM = 300;
/** Without knowing where home is, only this far is surely not on the way. */
const FAR_FROM_ANYWHERE_KM = 400;
/** A journey this long on the first or last day is the way there or home. */
const LONG_JOURNEY = 90;
/** A bus ride shorter than this is a city bus, which nobody books. */
const LONG_RIDE = 45;
/** An end this much later is the afternoon that was meant: 1 PM to 5 PM. */
const LONGEST_AFTERNOON = 8 * 60;

const CITY_RIDE = /\b(?:subway|metro|tram|underground|streetcar|light rail)\b/i;
const LONG_HAUL = new Set(["Flight", "Train", "Bus", "Ferry"]);

const days = (count: number) => (count === 1 ? "The day" : `${count} days`);

/** A plane, train, bus or ferry between towns, not a ride across one. */
export function isLongHaul(plan: Activity): boolean {
  if (plan.category !== "travel" || CITY_RIDE.test(plan.title)) return false;
  // "Ride to the bus stop" is no bus.
  const mode = modeOf(plan);
  if (mode && TRAVEL_MODES[mode].ownPace) return false;
  const kind = planKind(plan).label;
  if (!LONG_HAUL.has(kind)) return false;
  const span = spanOf(plan);
  return !(kind === "Bus" && span?.end && span.end - span.start < LONG_RIDE);
}

/** Times that can't be: an end before the start, or leaving after it began. */
export function timesTheWrongWay(plans: Activity[]): TripFinding[] {
  return plans.flatMap((plan) => {
    if (!plan.start_time) return [];
    const start = toMinutes(plan.start_time);
    if (plan.end_time && endsBeforeItStarts(plan)) {
      const later = toMinutes(plan.end_time) + DAY_MINUTES / 2;
      const meant = later > start && later - start <= LONGEST_AFTERNOON;
      const end = toClock(later);
      return finding("backwards", {
        day: plan.day,
        plans: [plan],
        text: `${plan.title} starts at ${formatTime(plan.start_time)} and ends at ${formatTime(plan.end_time)}.`,
        short: "Ends before it starts",
        fix: meant
          ? {
              do: "times",
              words: `End at ${formatTime(end)}`,
              done: `${plan.title} now ends at ${formatTime(end)}`,
              planId: plan.id,
              from: slotOf(plan),
              to: { ...slotOf(plan), end_time: end },
            }
          : open(plan, "Set the times"),
      });
    }
    const late = plan.leave_at ? toMinutes(plan.leave_at) - start : 0;
    // Leaving at 11 PM for something at 1 AM is the evening before.
    if (late <= 0 || late > DAY_MINUTES / 2) return [];
    return finding("backwards", {
      day: plan.day,
      plans: [plan],
      text: `Leaving for ${plan.title} is set for ${formatTime(plan.leave_at as string)}, after it starts at ${formatTime(plan.start_time)}.`,
      short: "Leaving after it starts",
      fix: {
        do: "times",
        words: "Clear the leave time",
        done: "Leave time cleared",
        planId: plan.id,
        from: slotOf(plan),
        to: { ...slotOf(plan), leave_at: null },
      },
    });
  });
}

/** Plans on days before the trip starts or after it ends. */
export function outsideTheTrip(plans: Activity[], trip: Dates): TripFinding[] {
  return plans.flatMap((plan) => {
    const early = daysBetween(plan.day, trip.start_date);
    const late = daysBetween(trip.end_date, plan.day);
    if (isStay(plan) && plan.end_day && plan.end_day > trip.end_date) {
      if (late <= 0) {
        return finding("outside", {
          day: plan.end_day,
          plans: [plan],
          text: `Check-out from ${stayName(plan.title)} is ${formatShortDay(plan.end_day)}, and the trip ends ${formatShortDay(trip.end_date)}.`,
          short: "Check-out is after the trip ends",
          fix: open(plan, "Set the days"),
        });
      }
    }
    // Packing the night before, and errands ahead of it, are no mistake.
    // Neither is an evening flight out or a night at the airport.
    if (early > 0 && (isTimeIn(plan) || plan.category === "other")) return [];
    if (late > 0 && isTimeIn(plan)) return [];
    const isTheWay = plan.category === "travel" || isStay(plan);
    if (Math.max(early, late) <= (isTheWay ? 1 : 0)) return [];
    const when = early > 0 ? "before the trip starts" : "after the trip ends";
    return finding("outside", {
      day: plan.day,
      plans: [plan],
      text: `${plan.title} is on ${formatShortDay(plan.day)}, ${when}.`,
      short: `${days(Math.max(early, late))} ${when}`,
      fix: open(plan, "Pick a day"),
    });
  });
}

/** Where they sleep the night before a day, and the night after. */
function staysAround(day: string, plans: Activity[]): Point[] {
  return plans.flatMap((plan) => {
    const point = pointOf(plan);
    const here =
      isStay(plan) && plan.day <= day && day <= (plan.end_day ?? plan.day);
    return here && point ? [point] : [];
  });
}

const nearest = (place: Point, others: Point[]) =>
  Math.min(...others.map((other) => kilometres(place, other)));

/** Plans in another town than the one they sleep in that day. */
export function inTheWrongTown(
  plans: Activity[],
  trip: Dates,
  home: Point | null,
): TripFinding[] {
  return plans.flatMap((plan) => {
    const place = pointOf(plan);
    if (!place || isStay(plan) || plan.category === "travel") return [];
    // A day with a journey on it may well be spent in two towns.
    const travels = plans.some(
      (other) => other.day === plan.day && other.category === "travel",
    );
    const stays = staysAround(plan.day, plans);
    if (travels || stays.length === 0) return [];

    const away = nearest(place, stays);
    const onTheWay = plan.day <= trip.start_date || plan.day >= trip.end_date;
    const tooFar = !onTheWay
      ? away > ANOTHER_TOWN_KM
      : home
        ? away > ANOTHER_TOWN_KM &&
          kilometres(home, place) + away - nearest(home, stays) >
            OUT_OF_THE_WAY_KM
        : away > FAR_FROM_ANYWHERE_KM;
    if (!tooFar) return [];
    const miles = aboutMiles(away);
    return finding("far", {
      day: plan.day,
      plans: [plan],
      text: `${plan.title} is ${miles} from where you are staying on ${formatShortDay(plan.day)}.`,
      short: `${miles[0].toUpperCase()}${miles.slice(1)} from your stay`,
      fix: open(plan, "Check the place"),
    });
  });
}

/**
 * The journey there on the first day, and the one home on the last. A drive
 * on those days can also be a day out, so it only counts when it ends where
 * they stay, or at home.
 */
function theWayThereAndHome(
  plans: Activity[],
  trip: Dates,
  stay: Point | undefined,
  home: Point | null,
) {
  const journeys = plans
    .flatMap((plan) => {
      const span = plan.category === "travel" ? spanOf(plan) : null;
      return span ? [{ plan, ...span }] : [];
    })
    .sort((a, b) => a.start - b.start);
  const endsAt = (plan: Activity, there: Point | null | undefined) => {
    const place = pointOf(plan);
    return Boolean(there && place && kilometres(there, place) <= NEARBY_KM);
  };
  const isLongDrive = ({ plan, start, end }: (typeof journeys)[number]) =>
    end !== null && end - start >= LONG_JOURNEY && !isReturn(plan);
  return {
    there: journeys.findLast(
      (one) =>
        one.plan.day <= trip.start_date &&
        (isLongHaul(one.plan) || (isLongDrive(one) && endsAt(one.plan, stay))),
    ),
    home: journeys.find(
      ({ plan }) =>
        plan.day >= trip.end_date &&
        (goesHome(plan) || isLongHaul(plan) || endsAt(plan, home)),
    ),
  };
}

/** Plans near where they stay, before they get there or after they have left. */
export function whileNotThere(
  plans: Activity[],
  trip: Dates,
  home: Point | null,
): TripFinding[] {
  const stays = plans.filter(isStay).sort((a, b) => a.day.localeCompare(b.day));
  const first = stays.map(pointOf).find((point) => point !== null);
  const last = stays.map(pointOf).findLast((point) => point !== null);
  const { there, home: back } = theWayThereAndHome(plans, trip, first, home);
  /** At the stay's end of the journey, and not back at home's. */
  const isAt = (plan: Activity, stay: Point | undefined) => {
    const place = pointOf(plan);
    if (!place || !stay || kilometres(place, stay) > NEARBY_KM) return false;
    return !home || kilometres(home, stay) > 2 * NEARBY_KM;
  };
  const sameTrip = trip.start_date === trip.end_date;

  return plans.flatMap((plan) => {
    const span = spanOf(plan);
    if (!span || plan.category === "travel" || isTimeIn(plan)) return [];
    if (back && !sameTrip && span.start >= back.start && isAt(plan, last)) {
      return finding("after-home", {
        day: plan.day,
        plans: [plan],
        text: `${plan.title} is at ${formatTime(plan.start_time as string)}, after ${back.plan.title} at ${formatTime(back.plan.start_time as string)}.`,
        short: "After you leave for home",
        fix: open(plan, "Pick another time"),
      });
    }
    const arrives = there && (there.end ?? there.start);
    if (arrives && !sameTrip && span.start < arrives && isAt(plan, first)) {
      return finding("before-arrival", {
        day: plan.day,
        plans: [plan],
        text: `${plan.title} is at ${formatTime(plan.start_time as string)}, before ${there.plan.title} ${there.end ? `gets in at ${formatTime(toClock(there.end))}` : `leaves at ${formatTime(there.plan.start_time as string)}`}.`,
        short: "Before you get there",
        fix: open(plan, "Pick another time"),
      });
    }
    return [];
  });
}

const coversNight = (stay: Activity, night: string) =>
  stay.end_day ? stay.day <= night && night < stay.end_day : stay.day === night;

/**
 * The nights nobody has a bed for. A stay with no check-out day covers its
 * own night, and so does a train or a flight that runs through it. A stay that
 * was skipped, or is only an idea, is no bed.
 */
export function nightsWithoutAStay(
  nights: string[],
  plans: Activity[],
): string[] {
  const firm = plans.filter(isFirm);
  return nights.filter(
    (night) =>
      !firm.some((plan) =>
        isStay(plan)
          ? coversNight(plan, night)
          : plan.category === "travel" &&
            plan.day === night &&
            plan.start_time !== null &&
            plan.end_time !== null &&
            toMinutes(plan.end_time) < toMinutes(plan.start_time),
      ),
  );
}

/** Two places to sleep on the same night, unless they are for different people. */
export function twoStays(
  plans: Activity[],
  nights: string[],
  apart: (a: Activity, b: Activity) => boolean,
): TripFinding[] {
  const stays = plans.filter(isStay);
  return stays.flatMap((one, index) =>
    stays.slice(index + 1).flatMap((two) => {
      const both = nights.filter(
        (night) => coversNight(one, night) && coversNight(two, night),
      );
      // Two rooms in one place are one place to stay.
      const a = pointOf(one);
      const b = pointOf(two);
      const together =
        (a && b && kilometres(a, b) < 0.2) ||
        (one.location !== null && one.location === two.location);
      if (both.length === 0 || together || apart(one, two)) return [];
      const [earlier, later] = one.day <= two.day ? [one, two] : [two, one];
      return finding("two-stays", {
        day: both[0],
        plans: [earlier, later],
        text: `${stayName(earlier.title)} and ${stayName(later.title)} both cover the night of ${formatShortDay(both[0])}${both.length > 1 ? `, and ${both.length - 1} more` : ""}.`,
        short: "Two stays on the same night",
        fix: open(earlier, "Set the days"),
      });
    }),
  );
}

/** Another place to sleep on a night this stay covers, or null. */
export function otherStay(
  stay: Activity,
  plans: Activity[],
  apart: (a: Activity, b: Activity) => boolean,
): Activity | null {
  if (!isStay(stay) || !isFirm(stay)) return null;
  const last = addDays(stay.end_day ?? addDays(stay.day, 1), -1);
  const nights = eachDay(stay.day, last);
  return (
    plans.find(
      (other) =>
        other.id !== stay.id &&
        isFirm(other) &&
        !other.on_shelf &&
        twoStays([stay, other], nights, apart).length > 0,
    ) ?? null
  );
}

/** Nobody books a night at a friend's, or at home. */
const WITH_SOMEONE =
  /\b(?:friends?|family|parents|mom|mum|dad|brother|sister|aunt|uncle|cousins?|grand(?:ma|pa|parents)|home)\b|['’]s? (?:house|place|apartment|couch|condo)\b/i;

/** Planes, trains, buses, ferries and stays that are planned and not booked. */
export function notBooked(plans: Activity[]): TripFinding[] {
  return plans
    .filter(
      (plan) =>
        (isStay(plan) ? !WITH_SOMEONE.test(plan.title) : isLongHaul(plan)) &&
        plan.status === "planned" &&
        !plan.confirmation?.trim() &&
        !plan.entry?.trim(),
    )
    .map((plan) =>
      finding("not-booked", {
        day: plan.day,
        plans: [plan],
        text: `${plan.title} is on the plan and not marked booked.`,
        short: "Not marked booked",
        fix: open(plan, "Add the booking"),
      }),
    );
}

/** A flight out with nothing back, or a trip by train with no train on it. */
export function noWayThereOrHome(
  plans: Activity[],
  trip: Dates,
  tripMode: TravelMode,
): TripFinding[] {
  if (daysBetween(trip.start_date, trip.end_date) < 1) return [];
  const travel = plans.filter((plan) => plan.category === "travel");
  const there = travel.filter((plan) => plan.day <= trip.start_date);
  const back = travel.filter((plan) => plan.day >= trip.end_date);
  const missing = (way: "there" | "home", day: string) =>
    finding("no-way", {
      day,
      text: `How you get ${way} is not on the plan yet.`,
      short: `No way ${way} yet`,
      key: way,
      fix: {
        do: "add",
        words: `Add the way ${way}`,
        category: "travel",
        day,
      },
    });
  const publicMode = ["train", "bus", "plane", "ferry"].includes(tripMode);
  if (there.length === 0 && (back.some(isLongHaul) || publicMode)) {
    return [missing("there", trip.start_date)];
  }
  if (back.length === 0 && (there.some(isLongHaul) || publicMode)) {
    return [missing("home", trip.end_date)];
  }
  return [];
}

/** The nights of a trip, from a day on. */
export function nightsOf(trip: Dates, from = ""): string[] {
  if (trip.start_date >= trip.end_date) return [];
  return eachDay(trip.start_date, addDays(trip.end_date, -1)).filter(
    (night) => night >= from,
  );
}
