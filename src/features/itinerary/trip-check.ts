/**
 * A read-through of a whole trip for the things that tend to go wrong on the
 * day: a night with nowhere to sleep, two plans at the same time, a booking
 * with no confirmation code, a ticket not in hand. Each finding is one plain
 * sentence, a shorter one to go under the plan itself, and where there is one,
 * a single thing to do about it. Nothing is scored and nothing is called
 * overdue. What is wrong between two plans is in `day-problems.ts`, and what
 * is wrong with the trip around them in `trip-problems.ts`.
 *
 * The full-day, twice-on-a-day, no-place and may-need-booking checks are
 * adapted from NomadNote (github.com/Ghostsheep1/NomadNote, MIT, Copyright (c)
 * 2026 Henrique Ribeiro): `analyzeTrip` in `features/itinerary/algorithm.ts`
 * and `estimateReservationRisk` in `components/TripStressRadar.tsx`. NomadNote
 * folds them into a stress score out of 100; here each one stays a sentence.
 * See THIRD_PARTY_NOTICES.md. The other checks are Tripkit's own.
 */
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity, TravelMode, Trip } from "@/lib/database.types";
import { addDays, eachDay, formatDays, formatShortDay } from "@/lib/dates";
import { type DayContext, dayContext } from "./day-problems";
import { byTime } from "./days";
import { finding, type TripCheckWeight, type TripFinding } from "./finding";
import { brief, open, type TripFix } from "./fixes";
import { gotWords, isMany } from "./in-hand";
import { isTimeIn } from "./kinds";
import { pairFindings } from "./pair-findings";
import { isFirm, isStay, toMinutes } from "./slots";
import {
  inTheWrongTown,
  isLongHaul,
  nightsOf,
  nightsWithoutAStay,
  notBooked,
  noWayThereOrHome,
  outsideTheTrip,
  timesTheWrongWay,
  twoStays,
  whileNotThere,
} from "./trip-problems";

export type {
  TripCheckKind,
  TripCheckWeight,
  TripFinding,
} from "./finding";

/** Everything here is optional: what isn't known is not found fault with. */
export type TripCheckOptions = {
  /** Leave out days before this one, so a trip under way is not told about yesterday. */
  from?: string;
  /** The minute it is on that day, so that nothing is moved into the past. */
  minute?: number;
  /** This many plans or more in one day counts as a full day. */
  fullDay?: number;
  /** Travel times and when to get ready, by the plan's id. */
  timings?: ReadonlyMap<string, PlanTiming>;
  /** Minutes on the road, by `legKey`. */
  drives?: ReadonlyMap<string, number>;
  /** The usual way of getting around on this trip. */
  tripMode?: TravelMode;
  /** Where they live, once it is on the map. */
  home?: { lat: number; lon: number } | null;
  /** True when nobody is at both plans, so they can be at the same time. */
  apart?: DayContext["apart"];
  /** True for a plan that is behind them. */
  isOver?: (plan: Activity) => boolean;
};

const ORDER: TripCheckWeight[] = ["fix", "look", "note"];

/** Seven plans in a day, not counting the stay or time spent getting ready. */
const FULL_DAY = 7;
const EVENING = 17 * 60;

// From NomadNote's estimateReservationRisk, with the words a winter trip adds.
// Whole words: a "show" is booked, a shower isn't.
const BOOKING_WORDS =
  /\b(?:reservations?|reserve|bookings?|tickets?|timed|shows?|tours?|tastings?|omakase|lessons?|rentals?|spa|massages?|sleighs?|concerts?|snowmobil(?:es?|ing)|dog ?sled(?:ding)?|horse(?:s|back)?|riding|call ahead)\b/i;
/** "No reservation needed", "without a ticket". */
const NO_BOOKING =
  /\b(?:no|without|don['’]t need)\b[^.!?\n]{0,20}\b(?:reserv|book|ticket)/i;
const DINNER = /\b(?:dinner|supper)\b/i;
/** Nobody books a table where they cook, or have it brought. */
const EATEN_IN =
  /\b(?:cook(?:ing)?|take-?out|leftovers|at home|room service)\b/i;

/** "Fri, Jan 1", "Fri, Jan 1 and Sat, Jan 2", or "Jan 1 to 4" for days in a row. */
function listDays(days: string[]): string {
  const runs: string[][] = [];
  for (const day of days) {
    const run = runs.at(-1);
    if (run && addDays(run[run.length - 1], 1) === day) run.push(day);
    else runs.push([day]);
  }
  const names = runs.flatMap((run) =>
    run.length < 3
      ? run.map(formatShortDay)
      : [formatDays(run[0], run[run.length - 1]).replace(" – ", " to ")],
  );
  if (names.length < 3) return names.join(" and ");
  return `${names.slice(0, -1).join("; ")} and ${names[names.length - 1]}`;
}

/** A meal out in the evening, by its hour, its part of the day or its name. */
function isDinnerOut(plan: Activity): boolean {
  if (plan.category !== "food" || plan.goes_to) return false;
  if (EATEN_IN.test(plan.title)) return false;
  const at = plan.start_time ? toMinutes(plan.start_time) : plan.place_at;
  return at === null ? DINNER.test(plan.title) : at >= EVENING;
}

function mayNeedBooking(plan: Activity): boolean {
  if (plan.status !== "planned" || plan.confirmation?.trim()) return false;
  if (plan.entry?.trim() || isStay(plan) || isTimeIn(plan)) return false;
  // Those are said by `notBooked`, and once is enough.
  if (isLongHaul(plan)) return false;
  const words = `${plan.title}\n${plan.notes ?? ""}`;
  if (NO_BOOKING.test(words)) return false;
  return BOOKING_WORDS.test(words) || isDinnerOut(plan);
}

/** The nights with nowhere to sleep, as one finding. */
function noStay(plans: Activity[], nights: string[]): TripFinding[] {
  const bare = nightsWithoutAStay(nights, plans);
  if (bare.length === 0) return [];
  const none = !plans.some(isStay);
  return [
    finding("no-stay", {
      day: none ? null : bare[0],
      text: none
        ? "Nowhere to stay is on the plan yet."
        : bare.length === 1
          ? `No stay yet for the night of ${listDays(bare)}.`
          : `No stay yet for ${bare.length} nights: ${listDays(bare)}.`,
      short:
        bare.length === 1
          ? "No stay for 1 night"
          : `No stay for ${bare.length} nights`,
      detail: bare.length === 1 ? undefined : listDays(bare),
      // Which nights, by the first and how many, so that it asks again when
      // another night comes open.
      key: `${bare[0]}:${bare.length}`,
      fix: {
        do: "add",
        words: "Add a stay",
        category: "lodging",
        day: bare[0],
      },
    }),
  ];
}

/** Bookings with something missing, and plans that may want one. */
function bookings(plans: Activity[]): TripFinding[] {
  return plans.flatMap((plan) => {
    const found: TripFinding[] = [];
    const say = (
      kind: "no-code" | "no-time" | "entry" | "may-need-booking",
      text: string,
      short: string,
      fix: TripFix,
    ) =>
      found.push(
        finding(kind, { day: plan.day, plans: [plan], text, short, fix }),
      );
    if (plan.status === "booked" && !plan.confirmation?.trim()) {
      say(
        "no-code",
        `${plan.title} is booked, with no confirmation code saved.`,
        "No confirmation code yet",
        open(plan, "Add the code"),
      );
    }
    if (plan.status === "booked" && !plan.start_time && !isStay(plan)) {
      say(
        "no-time",
        `${plan.title} is booked, with no time on it.`,
        "Booked, with no time",
        open(plan, "Set the time"),
      );
    } else if (
      plan.status === "booked" &&
      plan.start_time &&
      !plan.end_time &&
      isLongHaul(plan)
    ) {
      say(
        "no-time",
        `${plan.title} is booked, with only one of its two times.`,
        "Booked, with only one time",
        open(plan, "Set the time"),
      );
    }
    const entry = plan.entry?.trim();
    if (entry && !plan.entry_ready) {
      const many = isMany(entry);
      say(
        "entry",
        `${entry} for ${plan.title} ${many ? "are" : "is"} not in hand yet.`,
        `${brief(entry, 26)} not in hand yet`,
        {
          do: "ready",
          words: gotWords(entry),
          done: `${entry} in hand`,
          planId: plan.id,
        },
      );
    }
    if (mayNeedBooking(plan)) {
      say(
        "may-need-booking",
        `${plan.title} may need booking, and is not marked booked.`,
        "May need booking",
        open(plan, "Add the booking"),
      );
    }
    return found;
  });
}

/** Days with a lot on them, and a plan that is on one day twice. */
function crowded(day: string, today: Activity[], full: number): TripFinding[] {
  const found: TripFinding[] = [];
  const doing = today.filter((plan) => !isStay(plan) && !isTimeIn(plan));
  if (doing.length >= full) {
    found.push(
      finding("full-day", {
        day,
        plans: doing,
        on: null,
        text: `${formatShortDay(day)} has ${doing.length} plans. Something may need to move.`,
        short: `${doing.length} plans in one day`,
        key: day,
      }),
    );
  }
  const seen = new Map<string, Activity>();
  for (const plan of today) {
    const name = plan.title.trim().toLowerCase();
    const earlier = seen.get(name);
    if (earlier) {
      found.push(
        finding("twice", {
          day,
          plans: [earlier, plan],
          text: `${earlier.title.trim()} is on ${formatShortDay(day)} twice.`,
          short: "On this day twice",
        }),
      );
    } else {
      seen.set(name, plan);
    }
  }
  return found;
}

/** Plans with no address, which have no travel time. */
function noPlace(plans: Activity[]): TripFinding[] {
  const found = plans
    .filter((plan) => isStay(plan) && !plan.location?.trim())
    .map((stay) =>
      finding("no-place", {
        day: stay.day,
        plans: [stay],
        text: `${stay.title} has no address, so travel times from it are missing.`,
        short: "No address, so no travel times",
        fix: open(stay, "Add the address"),
      }),
    );
  const placeless = plans.filter(
    (plan) =>
      !isStay(plan) &&
      !isTimeIn(plan) &&
      plan.category !== "travel" &&
      plan.category !== "downtime" &&
      !plan.location?.trim(),
  );
  if (placeless.length === 1) {
    const [plan] = placeless;
    found.push(
      finding("no-place", {
        day: plan.day,
        plans: placeless,
        text: `${plan.title} has no place yet, so there is no travel time for it.`,
        short: "No place, so no travel time",
        fix: open(plan, "Add the place"),
      }),
    );
  } else if (placeless.length > 1) {
    found.push(
      finding("no-place", {
        day: null,
        plans: placeless,
        on: null,
        text: `${placeless.length} plans have no place yet, so there is no travel time for them.`,
        short: `${placeless.length} plans have no place yet`,
        key: "several",
      }),
    );
  }
  return found;
}

/**
 * Everything worth a second look on a trip, most pressing first and then in
 * day order. An empty trip returns nothing: there is no point telling someone
 * who has just started that every day is open.
 */
export function checkTrip(
  trip: Pick<Trip, "start_date" | "end_date">,
  activities: Activity[],
  options: TripCheckOptions = {},
): TripFinding[] {
  const plans = activities.filter(isFirm);
  if (plans.length === 0) return [];

  const {
    from = "",
    minute,
    fullDay = FULL_DAY,
    tripMode = "drive",
    home = null,
    isOver = () => false,
  } = options;
  const context = dayContext(plans, options);
  const ahead = plans.filter((plan) => plan.day >= from && !isOver(plan));
  const days = [
    ...new Set([
      ...eachDay(trip.start_date, trip.end_date),
      ...plans.map((plan) => plan.day),
    ]),
  ]
    .filter((day) => day >= from)
    .sort();
  const nights = nightsOf(trip, from);

  const wrongTimes = timesTheWrongWay(ahead);
  const pairs = pairFindings(plans, trip, context, {
    isOver: (plan) => plan.day < from || isOver(plan),
    now: from && minute !== undefined ? { day: from, minute } : undefined,
  });
  // A plan that is already marked for its times is not marked for them twice.
  const marked = new Set(pairs.flatMap(({ planIds }) => planIds));
  const coming = new Set(ahead.map((plan) => plan.id));
  const isComing = ({ planIds }: TripFinding) =>
    planIds.some((id) => coming.has(id));

  const open: string[] = [];
  const byDay = days.flatMap((day) => {
    const today = plans.filter((plan) => plan.day === day).sort(byTime);
    const doing = today.some((plan) => !isStay(plan) && !isTimeIn(plan));
    const inTrip = trip.start_date <= day && day <= trip.end_date;
    if (!doing && inTrip) open.push(day);
    return crowded(day, today, fullDay);
  });

  const findings = [
    ...noStay(plans, nights),
    ...noWayThereOrHome(plans, trip, tripMode).filter(
      ({ day }) => (day ?? "") >= from,
    ),
    ...wrongTimes,
    ...pairs,
    ...whileNotThere(plans, trip, home).filter(
      (one) => isComing(one) && !marked.has(one.planIds[0]),
    ),
    ...outsideTheTrip(ahead, trip),
    ...inTheWrongTown(plans, trip, home).filter(isComing),
    ...twoStays(plans, nights, context.apart),
    ...notBooked(ahead),
    ...bookings(ahead),
    ...byDay,
    ...noPlace(ahead),
  ];
  if (open.length > 0) {
    findings.push(
      finding("open-day", {
        day: open[0],
        text: `Nothing is planned yet for ${listDays(open)}.`,
        short: "Nothing planned yet",
        key: `${open[0]}:${open.length}`,
      }),
    );
  }

  return findings.sort(
    (a, b) =>
      ORDER.indexOf(a.weight) - ORDER.indexOf(b.weight) ||
      (a.day ?? "").localeCompare(b.day ?? ""),
  );
}

/** What there is to say about one plan, most pressing first. */
export function findingsFor(
  findings: TripFinding[],
  planId: string,
): TripFinding[] {
  return findings.filter((one) => one.on === planId);
}

/** One line for the top of the list: "All set", or how many things to look at. */
export function tripCheckLine(findings: TripFinding[]): string {
  const pressing = findings.filter((one) => one.weight !== "note");
  if (pressing.length === 0) return "Nothing needs fixing.";
  return pressing.length === 1
    ? "1 thing to look at before you go."
    : `${pressing.length} things to look at before you go.`;
}
