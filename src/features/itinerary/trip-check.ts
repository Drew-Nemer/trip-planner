/**
 * A read-through of a whole trip for the things that tend to go wrong on the
 * day: a night with nowhere to sleep, two plans at the same time, a booking
 * with no confirmation code, a ticket not in hand. Each finding is one plain
 * sentence and the plans it is about, so a screen can list them and open the
 * plan to put it right. Nothing is scored and nothing is called overdue.
 *
 * The full-day, twice-on-a-day, no-place and may-need-booking checks are
 * adapted from NomadNote (github.com/Ghostsheep1/NomadNote, MIT, Copyright (c)
 * 2026 Henrique Ribeiro): `analyzeTrip` in `features/itinerary/algorithm.ts`
 * and `estimateReservationRisk` in `components/TripStressRadar.tsx`. NomadNote
 * folds them into a stress score out of 100; here each one stays a sentence.
 * See THIRD_PARTY_NOTICES.md. The other checks are Tripkit's own.
 */
import type { Activity, Trip } from "@/lib/database.types";
import { eachDay, formatShortDay, formatTime } from "@/lib/dates";
import { byTime } from "./days";
import { isTimeIn } from "./kinds";

export type TripCheckKind =
  | "no-stay"
  | "clash"
  | "tight"
  | "no-code"
  | "may-need-booking"
  | "entry"
  | "no-time"
  | "full-day"
  | "twice"
  | "no-place"
  | "open-day";

/**
 * How much a finding matters. "fix": the day will go wrong as it stands.
 * "look": worth a look before leaving. "note": good to know, fine to leave.
 */
export type TripCheckWeight = "fix" | "look" | "note";

export type TripFinding = {
  kind: TripCheckKind;
  weight: TripCheckWeight;
  /** The day it is about, or null for something about the whole trip. */
  day: string | null;
  /** The plans it is about, for opening the right one. */
  planIds: string[];
  text: string;
};

export type TripCheckOptions = {
  /** Leave out days before this one, so a trip under way is not told about yesterday. */
  from?: string;
  /** This many plans or more in one day counts as a full day. */
  fullDay?: number;
};

const WEIGHT: Record<TripCheckKind, TripCheckWeight> = {
  "no-stay": "fix",
  clash: "fix",
  tight: "fix",
  "no-code": "look",
  "may-need-booking": "look",
  entry: "look",
  "no-time": "look",
  "full-day": "note",
  twice: "note",
  "no-place": "note",
  "open-day": "note",
};

const ORDER: TripCheckWeight[] = ["fix", "look", "note"];

/** Seven plans in a day, not counting the stay or time spent getting ready. */
const FULL_DAY = 7;
const EVENING = 17 * 60;

// From NomadNote's estimateReservationRisk, with the words a ski trip adds.
const BOOKING_WORDS =
  /reservation|reserve|booking|ticket|timed|show|tour|tasting|omakase|lesson|rental|spa|massage|sleigh|concert/i;

function minutes(clock: string): number {
  const [hours, mins] = clock.split(":").map(Number);
  return hours * 60 + mins;
}

function firm(activity: Activity): boolean {
  return activity.status !== "idea" && activity.status !== "skipped";
}

function isStay(activity: Activity): boolean {
  return activity.category === "lodging";
}

/** "Fri, Jan 1", "Fri, Jan 1 and Sat, Jan 2" or "Fri, Jan 1, Sat, Jan 2 and Sun, Jan 3". */
function listDays(days: string[]): string {
  const names = days.map(formatShortDay);
  if (names.length < 3) return names.join(" and ");
  return `${names.slice(0, -1).join("; ")} and ${names[names.length - 1]}`;
}

/** The nights of the trip nobody has a bed for. A stay with no check-out day covers its own night. */
function nightsWithoutAStay(nights: string[], stays: Activity[]): string[] {
  return nights.filter(
    (night) =>
      !stays.some((stay) =>
        stay.end_day
          ? stay.day <= night && night < stay.end_day
          : stay.day === night,
      ),
  );
}

/** When a plan is over, if it says so and ends the same day. A stay is a moment, not a span. */
function endOf(plan: Activity): number | null {
  if (isStay(plan) || !plan.start_time || !plan.end_time) return null;
  const end = minutes(plan.end_time);
  return end > minutes(plan.start_time) ? end : null;
}

function mayNeedBooking(plan: Activity): boolean {
  if (plan.status !== "planned" || plan.confirmation?.trim()) return false;
  if (plan.entry?.trim() || isStay(plan) || isTimeIn(plan)) return false;
  if (BOOKING_WORDS.test(`${plan.title} ${plan.notes ?? ""}`)) return true;
  return (
    plan.category === "food" &&
    plan.start_time !== null &&
    minutes(plan.start_time) >= EVENING
  );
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
  const plans = activities.filter(firm);
  if (plans.length === 0) return [];

  const from = options.from ?? "";
  const fullDay = options.fullDay ?? FULL_DAY;
  const findings: TripFinding[] = [];
  const add = (
    kind: TripCheckKind,
    day: string | null,
    about: Activity[],
    text: string,
  ) =>
    findings.push({
      kind,
      weight: WEIGHT[kind],
      day,
      planIds: about.map((plan) => plan.id),
      text,
    });

  const tripDays = eachDay(trip.start_date, trip.end_date).filter(
    (day) => day >= from,
  );
  const lastDay = trip.end_date;
  const stays = plans.filter(isStay);

  const nights = tripDays.filter((day) => day < lastDay);
  if (nights.length > 0 && stays.length === 0) {
    add("no-stay", null, [], "Nowhere to stay is on the plan yet.");
  } else {
    const bare = nightsWithoutAStay(nights, stays);
    if (bare.length === 1) {
      add(
        "no-stay",
        bare[0],
        [],
        `No stay yet for the night of ${listDays(bare)}.`,
      );
    } else if (bare.length > 1) {
      add(
        "no-stay",
        bare[0],
        [],
        `No stay yet for ${bare.length} nights: ${listDays(bare)}.`,
      );
    }
  }

  const days = [...new Set([...tripDays, ...plans.map((plan) => plan.day)])]
    .filter((day) => day >= from)
    .sort();

  const open: string[] = [];
  for (const day of days) {
    const today = plans.filter((plan) => plan.day === day).sort(byTime);
    const doing = today.filter((plan) => !isStay(plan) && !isTimeIn(plan));

    if (doing.length === 0 && tripDays.includes(day)) open.push(day);

    const timed = today.filter((plan) => plan.start_time && !isStay(plan));
    for (let i = 0; i < timed.length; i += 1) {
      const first = timed[i];
      const firstStart = minutes(first.start_time as string);
      const firstEnd = endOf(first);
      for (let j = i + 1; j < timed.length; j += 1) {
        const second = timed[j];
        const secondStart = minutes(second.start_time as string);
        if (secondStart === firstStart) {
          add(
            "clash",
            day,
            [first, second],
            `${first.title} and ${second.title} are both at ${formatTime(second.start_time as string)} on ${formatShortDay(day)}.`,
          );
        } else if (firstEnd !== null && secondStart < firstEnd) {
          add(
            "clash",
            day,
            [first, second],
            `${second.title} starts at ${formatTime(second.start_time as string)}, while ${first.title} runs until ${formatTime(first.end_time as string)}.`,
          );
        }
      }

      const next = timed[i + 1];
      if (!next || firstEnd === null) continue;
      const nextStart = minutes(next.start_time as string);
      if (nextStart < firstEnd) continue;
      if (next.leave_at && minutes(next.leave_at) < firstEnd) {
        add(
          "tight",
          day,
          [first, next],
          `Leaving for ${next.title} is set for ${formatTime(next.leave_at)}, but ${first.title} runs until ${formatTime(first.end_time as string)}.`,
        );
      } else if (
        next.travel_minutes !== null &&
        nextStart - firstEnd < next.travel_minutes
      ) {
        add(
          "tight",
          day,
          [first, next],
          `${first.title} ends at ${formatTime(first.end_time as string)} and ${next.title} starts at ${formatTime(next.start_time as string)}, with ${next.travel_minutes} min of travel between them.`,
        );
      }
    }

    for (const plan of today) {
      if (plan.status === "booked" && !plan.confirmation?.trim()) {
        add(
          "no-code",
          day,
          [plan],
          `${plan.title} is booked, with no confirmation code saved.`,
        );
      }
      if (plan.status === "booked" && !plan.start_time && !isStay(plan)) {
        add(
          "no-time",
          day,
          [plan],
          `${plan.title} is booked, with no time on it.`,
        );
      }
      if (plan.entry?.trim() && !plan.entry_ready) {
        add(
          "entry",
          day,
          [plan],
          `${plan.entry.trim()} for ${plan.title} is not in hand yet.`,
        );
      }
      if (mayNeedBooking(plan)) {
        add(
          "may-need-booking",
          day,
          [plan],
          `${plan.title} may need booking, and is not marked booked.`,
        );
      }
    }

    if (doing.length >= fullDay) {
      add(
        "full-day",
        day,
        doing,
        `${formatShortDay(day)} has ${doing.length} plans. Something may need to move.`,
      );
    }

    const seen = new Map<string, Activity>();
    for (const plan of today) {
      const key = plan.title.trim().toLowerCase();
      const earlier = seen.get(key);
      if (earlier) {
        add(
          "twice",
          day,
          [earlier, plan],
          `${earlier.title.trim()} is on ${formatShortDay(day)} twice.`,
        );
      } else {
        seen.set(key, plan);
      }
    }
  }

  const upcoming = plans.filter((plan) => plan.day >= from);
  for (const stay of upcoming.filter(isStay)) {
    if (!stay.location?.trim()) {
      add(
        "no-place",
        stay.day,
        [stay],
        `${stay.title} has no address, so travel times from it are missing.`,
      );
    }
  }
  const placeless = upcoming.filter(
    (plan) =>
      !isStay(plan) &&
      !isTimeIn(plan) &&
      plan.category !== "travel" &&
      plan.category !== "downtime" &&
      !plan.location?.trim(),
  );
  if (placeless.length === 1) {
    add(
      "no-place",
      placeless[0].day,
      placeless,
      `${placeless[0].title} has no place yet, so there is no travel time for it.`,
    );
  } else if (placeless.length > 1) {
    add(
      "no-place",
      null,
      placeless,
      `${placeless.length} plans have no place yet, so there is no travel time for them.`,
    );
  }

  if (open.length > 0) {
    add(
      "open-day",
      open[0],
      [],
      `Nothing is planned yet for ${listDays(open)}.`,
    );
  }

  return findings
    .map((finding, index) => ({ finding, index }))
    .sort(
      (a, b) =>
        ORDER.indexOf(a.finding.weight) - ORDER.indexOf(b.finding.weight) ||
        (a.finding.day ?? "").localeCompare(b.finding.day ?? "") ||
        a.index - b.index,
    )
    .map(({ finding }) => finding);
}

/** One line for the top of the list: "All set", or how many things to look at. */
export function tripCheckLine(findings: TripFinding[]): string {
  const pressing = findings.filter((finding) => finding.weight !== "note");
  if (pressing.length === 0) return "Nothing needs fixing.";
  return pressing.length === 1
    ? "1 thing to look at before you go."
    : `${pressing.length} things to look at before you go.`;
}
