import type { Now } from "@/components/use-now";
import { byTime } from "@/features/itinerary/days";
import type { TripCheckKind, TripFinding } from "@/features/itinerary/finding";
import { looseEnd } from "@/features/itinerary/loose-time";
import { isPlanOver } from "@/features/itinerary/over";
import { toMinutes } from "@/features/itinerary/slots";
import {
  nightsOf,
  nightsWithoutAStay,
} from "@/features/itinerary/trip-problems";
import type { Activity, Trip } from "@/lib/database.types";
import { addDays, formatShortDay, formatWeekday } from "@/lib/dates";

/**
 * What of a trip is booked, what still isn't, and which of it comes next.
 * A booking is a plan: nothing here is kept anywhere else, so a plan that is
 * moved or renamed is right here too.
 */

export const BOOKING_KINDS = {
  travel: "Travel",
  stays: "Stays",
  food: "Food",
  activities: "Activities",
} as const;

export type BookingKind = keyof typeof BOOKING_KINDS;

/** What the list can be narrowed to. Lives in the address as `?only=`. */
export type Only = BookingKind | "missing";

export function readOnly(value: string | string[] | undefined): Only | null {
  if (typeof value !== "string") return null;
  return value === "missing" || Object.hasOwn(BOOKING_KINDS, value)
    ? (value as Only)
    : null;
}

export function bookingKind(plan: Pick<Activity, "category">): BookingKind {
  switch (plan.category) {
    case "travel":
      return "travel";
    case "lodging":
      return "stays";
    case "food":
      return "food";
    default:
      return "activities";
  }
}

/**
 * Whether a plan is a booking. A finished one says "done" rather than
 * "booked", so its number counts as well as its status.
 */
export function isBooking(
  plan: Pick<Activity, "status" | "confirmation">,
): boolean {
  if (plan.status === "skipped") return false;
  return plan.status === "booked" || Boolean(plan.confirmation?.trim());
}

// ── When ──────────────────────────────────────────────────────────────────

/**
 * Where a plan stands in its day, in minutes: at its hour, or in the part of
 * the day it is for. Null when neither is known.
 */
const standsAt = ({ start_time, place_at }: Activity) =>
  start_time ? toMinutes(start_time) : place_at;

/** Something that lasts for days: a stay, or a car until it is returned. */
const lasts = (plan: Activity) =>
  plan.category === "lodging" || plan.end_day !== null;

/**
 * Whether something that lasts has begun: its check-in time has come, or its
 * first day where no time is known.
 */
export function hasBegun(plan: Activity, now: Now | null): boolean {
  if (!now || !lasts(plan) || now.today < plan.day) return false;
  return (
    now.today > plan.day || now.minutes >= toMinutes(plan.start_time ?? "00:00")
  );
}

/**
 * Where a booking stands in the list: the day and minute it is next needed. A
 * stay is needed at check-in, is simply there from then on, and is needed
 * again at check-out.
 */
export function neededAt(
  plan: Activity,
  now: Now | null,
): { day: string; at: number | null } {
  if (!now || !hasBegun(plan, now)) {
    return { day: plan.day, at: standsAt(plan) };
  }
  const leaves = now.today === plan.end_day && plan.end_time;
  return { day: now.today, at: leaves ? toMinutes(leaves) : null };
}

// ── What isn't booked ─────────────────────────────────────────────────────

/** Something the trip still needs a booking for. */
export type Gap = {
  key: string;
  day: string;
  /** Where it stands in that day, in minutes. */
  at: number | null;
  kind: BookingKind;
  /** "No place to stay", or "Lunch by the lake, no table". */
  text: string;
  /** "Tuesday night", for a stay. */
  nights: string | null;
  /** The day after the last of those nights. */
  until: string | null;
  /** The plan to open and book. Without one, something to add. */
  planId: string | null;
  /** What to tell the checks when it needs no booking after all. */
  checks: string[];
};

const UNBOOKED = new Set<TripCheckKind>([
  "not-booked",
  "may-need-booking",
  "entry",
]);

/** An ID or a permit has to be brought along, not booked. */
const BOUGHT = /ticket|booking|reservation|rental|voucher|\blift\b|\bpass\b/i;

/** What a plan is still without: "no table", "no lift tickets". */
function without(plan: Activity): string {
  const entry = plan.entry?.trim();
  if (entry && BOUGHT.test(entry))
    return `no ${entry[0].toLowerCase()}${entry.slice(1)}`;
  if (plan.category === "food") return "no table";
  return plan.category === "travel" ? "no ticket" : "not booked";
}

/** "Tuesday night", or "3 nights, Tue to Fri" for several in a row. */
function nightsIn([first, ...more]: string[]): string {
  if (more.length === 0) return `${formatWeekday(first)} night`;
  const until = addDays(first, more.length + 1);
  const [from, to] = [first, until].map((day) =>
    formatWeekday(day).slice(0, 3),
  );
  return more.length < 6
    ? `${more.length + 1} nights, ${from} to ${to}`
    : `${more.length + 1} nights from ${formatShortDay(first)}`;
}

/** Nights with no bed, those in a row as one. */
function bareNights(nights: string[], plans: Activity[]): Gap[] {
  const runs: string[][] = [];
  for (const night of nightsWithoutAStay(nights, plans)) {
    const last = runs.at(-1);
    if (last && addDays(last.at(-1) as string, 1) === night) last.push(night);
    else runs.push([night]);
  }
  return runs.map((run) => ({
    key: `night ${run[0]}`,
    day: run[0],
    at: null,
    kind: "stays",
    text: "No place to stay",
    nights: nightsIn(run),
    until: addDays(run[0], run.length),
    planId: null,
    checks: [],
  }));
}

/**
 * What the trip still needs booked, out of everything that was found when it
 * was read through for mistakes. What somebody said is fine isn't in there.
 */
export function gapsFrom(
  findings: TripFinding[],
  plans: Activity[],
  trip: Pick<Trip, "start_date" | "end_date">,
  today: string | null,
): Gap[] {
  const gaps = findings.some(({ kind }) => kind === "no-stay")
    ? bareNights(nightsOf(trip, today ?? undefined), plans)
    : [];
  for (const plan of plans) {
    if (isBooking(plan)) continue;
    const about = findings.filter(
      ({ kind, planIds }) =>
        UNBOOKED.has(kind) &&
        planIds.includes(plan.id) &&
        (kind !== "entry" || BOUGHT.test(plan.entry ?? "")),
    );
    if (about.length === 0) continue;
    gaps.push({
      key: plan.id,
      day: plan.day,
      at: standsAt(plan),
      kind: bookingKind(plan),
      text: `${plan.title.replace(/\?+$/, "")}, ${without(plan)}`,
      nights: null,
      until: null,
      planId: plan.id,
      checks: about.map(({ key }) => key),
    });
  }
  return gaps;
}

// ── The list ──────────────────────────────────────────────────────────────

export type Entry =
  | { type: "booking"; plan: Activity; next: boolean }
  | { type: "gap"; gap: Gap };

export type BookingDay = { day: string; entries: Entry[] };

export type BookingList = {
  days: BookingDay[];
  /** Bookings that are over, the latest first. */
  earlier: Activity[];
  /** How many bookings there are of each kind, and how many are missing. */
  counts: Record<"all" | Only, number>;
};

type Placed = { day: string; at: number | null; added: string; entry: Entry };

const DAY = 24 * 60;

/** By day, then as in the day list, with what stands nowhere in it last. */
function inOrder(a: Placed, b: Placed): number {
  return (
    a.day.localeCompare(b.day) ||
    (a.at ?? DAY) - (b.at ?? DAY) ||
    a.added.localeCompare(b.added)
  );
}

/** Whether the part of the day a plan is for has passed: no longer next. */
function hasPassed(plan: Activity, now: Now | null): boolean {
  const until = looseEnd(plan);
  return until !== null && now?.today === plan.day && now.minutes >= until;
}

/**
 * Lays a trip's bookings out by the day each is next needed, with what still
 * isn't booked in its place between them. The first one with a place in its
 * day ahead is the next one; with none ahead, that is where she is staying.
 */
export function listBookings(
  plans: Activity[],
  gaps: Gap[],
  now: Now | null,
  only: Only | null = null,
): BookingList {
  const bookings = plans.filter(isBooking);
  const counts: BookingList["counts"] = {
    all: bookings.length,
    travel: 0,
    stays: 0,
    food: 0,
    activities: 0,
    missing: gaps.length,
  };
  for (const plan of bookings) counts[bookingKind(plan)] += 1;

  const shown =
    only === "missing"
      ? []
      : bookings.filter((plan) => !only || bookingKind(plan) === only);
  const over = new Set(shown.filter((plan) => isPlanOver(plan, plans, now)));
  const ahead: Placed[] = shown
    .filter((plan) => !over.has(plan))
    .map((plan) => ({
      ...neededAt(plan, now),
      added: plan.created_at,
      entry: { type: "booking", plan, next: false },
    }));
  ahead.sort(inOrder);
  const next =
    ahead.find(
      ({ at, entry }) =>
        at !== null && entry.type === "booking" && !hasPassed(entry.plan, now),
    ) ?? ahead[0];
  if (next?.entry.type === "booking") next.entry.next = true;

  const missing: Placed[] = gaps
    .filter((gap) => !only || only === "missing" || gap.kind === only)
    .map((gap) => ({
      day: gap.day,
      at: gap.at,
      added: "",
      entry: { type: "gap", gap },
    }));

  const days: BookingDay[] = [];
  for (const { day, entry } of [...ahead, ...missing].sort(inOrder)) {
    const last = days.at(-1);
    if (last?.day === day) last.entries.push(entry);
    else days.push({ day, entries: [entry] });
  }

  return {
    days,
    earlier: [...over].sort(
      (a, b) => b.day.localeCompare(a.day) || byTime(b, a),
    ),
    counts,
  };
}
