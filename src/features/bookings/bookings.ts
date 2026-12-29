import type { Now } from "@/components/use-now";
import { byTime } from "@/features/itinerary/days";
import { isPlanOver } from "@/features/itinerary/over";
import {
  checkTrip,
  type TripCheckKind,
  type TripFinding,
} from "@/features/itinerary/trip-check";
import type { Activity, Trip } from "@/lib/database.types";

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

const clock = (time: string) => time.slice(0, 5);

/**
 * Where a booking stands in the list: the day and time it is next needed. A
 * stay is needed at check-in, is simply there on the days after, and again
 * at check-out.
 */
export function neededAt(
  plan: Activity,
  today: string | null,
): { day: string; time: string | null } {
  const start = plan.start_time && clock(plan.start_time);
  const lasts = plan.category === "lodging" || plan.end_day;
  if (!lasts || !today || today <= plan.day) {
    return { day: plan.day, time: start };
  }
  const leaves = today === plan.end_day && plan.end_time;
  return { day: today, time: leaves ? clock(plan.end_time as string) : null };
}

// ── What isn't booked ─────────────────────────────────────────────────────

/** Something the trip still needs a booking for. */
export type Gap = {
  key: string;
  day: string;
  time: string | null;
  kind: BookingKind;
  /** "No stay yet for the night of Fri, Jan 1", or the plan's name. */
  text: string;
  /** The plan it is about, to open and book. Without one, something to add. */
  plan: Activity | null;
};

const MISSING = new Set<TripCheckKind>([
  "no-stay",
  "may-need-booking",
  "entry",
]);

/** An ID or a permit has to be brought along, not booked. */
const BOUGHT = /ticket|booking|reservation|rental|voucher|\blift\b|\bpass\b/i;

function gapsIn(finding: TripFinding, plans: Activity[], start: string): Gap[] {
  if (!MISSING.has(finding.kind)) return [];
  if (finding.kind === "no-stay") {
    const day = finding.day ?? start;
    return [
      {
        key: `no-stay ${day}`,
        day,
        time: null,
        kind: "stays",
        text: finding.text.replace(/\.$/, ""),
        plan: null,
      },
    ];
  }
  return plans
    .filter((plan) => finding.planIds.includes(plan.id) && !isBooking(plan))
    .filter((plan) => finding.kind !== "entry" || BOUGHT.test(plan.entry ?? ""))
    .map((plan) => ({
      key: `${finding.kind} ${plan.id}`,
      day: plan.day,
      time: plan.start_time && clock(plan.start_time),
      kind: bookingKind(plan),
      text: plan.title,
      plan,
    }));
}

/** What the trip still needs booked, from today on. */
export function findGaps(
  trip: Pick<Trip, "start_date" | "end_date">,
  plans: Activity[],
  today: string | null,
): Gap[] {
  const from = today && today > trip.start_date ? today : undefined;
  return checkTrip(trip, plans, { from }).flatMap((finding) =>
    gapsIn(finding, plans, from ?? trip.start_date),
  );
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
  /** How many each choice in the View panel would show. */
  counts: Record<"all" | Only, number>;
};

type Placed = { day: string; time: string | null; added: string; entry: Entry };

/** By day, then by time, with what has no time after what does. */
function inOrder(a: Placed, b: Placed): number {
  return (
    a.day.localeCompare(b.day) ||
    (a.time ?? "24:00").localeCompare(b.time ?? "24:00") ||
    a.added.localeCompare(b.added)
  );
}

/**
 * Lays a trip's bookings out by the day each is next needed, with what still
 * isn't booked in its place between them. The first one with a time of its
 * own ahead is the next one; with none ahead, that is where she is staying.
 */
export function listBookings(
  plans: Activity[],
  gaps: Gap[],
  now: Now | null,
  only: Only | null = null,
): BookingList {
  const bookings = plans.filter(isBooking);
  const counts: BookingList["counts"] = {
    all: bookings.length + gaps.length,
    travel: 0,
    stays: 0,
    food: 0,
    activities: 0,
    missing: gaps.length,
  };
  for (const plan of bookings) counts[bookingKind(plan)] += 1;
  for (const gap of gaps) counts[gap.kind] += 1;

  const shown =
    only === "missing"
      ? []
      : bookings.filter((plan) => !only || bookingKind(plan) === only);
  const over = new Set(shown.filter((plan) => isPlanOver(plan, plans, now)));
  const ahead: Placed[] = shown
    .filter((plan) => !over.has(plan))
    .map((plan) => ({
      ...neededAt(plan, now?.today ?? null),
      added: plan.created_at,
      entry: { type: "booking", plan, next: false },
    }));
  ahead.sort(inOrder);
  const next = ahead.find(({ time }) => time !== null) ?? ahead[0];
  if (next?.entry.type === "booking") next.entry.next = true;

  const missing: Placed[] = gaps
    .filter((gap) => !only || only === "missing" || gap.kind === only)
    .map((gap) => ({
      day: gap.day,
      time: gap.time,
      added: gap.plan?.created_at ?? "",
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
