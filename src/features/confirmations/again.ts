import type { ReadPlan } from "./read";

/** A plan as it stands, with everything a confirmation can fill in. */
export type There = Omit<ReadPlan, "day"> & { day: string };

/** A booking read, and what it does to a plan that is there already. */
export type Found = ReadPlan & {
  /** The time it has on the plan, when the email moves it. */
  was?: string;
  /** The name of the plan that was only waiting for it. */
  fills?: string;
  /** The plan it may be for, which only a person can tell. */
  maybe?: { id: string; title: string };
};

/** A booking to save, and the plan somebody said it is for. */
export type ToSave = ReadPlan & { onto?: string };

/** What tells one booking from another. */
export type Booking = Pick<
  ReadPlan,
  "confirmation" | "day" | "category" | "title" | "start_time"
>;

/** "19:00:00" from the database and "19:00" from an email are one time. */
export const clock = (time: string | null) => time?.slice(0, 5) ?? null;

/**
 * Whether two plans are one booking. The number alone doesn't say: the way
 * there and the way back often share one, on the same day too.
 */
export const sameBooking = (a: Booking, b: Booking): boolean =>
  a.confirmation !== null &&
  a.confirmation === b.confirmation &&
  a.day === b.day &&
  a.category === b.category &&
  (a.category !== "travel" ||
    a.title === b.title ||
    clock(a.start_time) === clock(b.start_time));

/**
 * What to save when a booking on the plan is read a second time. The times
 * are the seller's to change, so a new one wins. Everything else is only
 * filled in where it is empty: a name, an address or a note she typed is
 * never replaced, and nothing is wiped because this email leaves it out.
 */
export function fillIn(there: There, found: ReadPlan): There {
  return {
    title: there.title,
    category: there.category,
    day: there.day,
    start_time: found.start_time ?? there.start_time,
    end_time: found.end_time ?? there.end_time,
    end_day: found.end_day ?? there.end_day,
    location: there.location ?? found.location,
    confirmation: there.confirmation,
    phone: there.phone ?? found.phone,
    url: there.url ?? found.url,
    entry: there.entry ?? found.entry,
    entry_ready: there.entry_ready || found.entry_ready,
    notes: there.notes ?? found.notes,
    // The seller's to change as well, and a day and its hour go together.
    ...(found.cancel_day
      ? { cancel_day: found.cancel_day, cancel_time: found.cancel_time }
      : { cancel_day: there.cancel_day, cancel_time: there.cancel_time }),
  };
}

/**
 * The start time a booking had before, when the email read now gives another
 * one: "7:30 PM, was 7 PM". Null when nothing moved.
 */
export function wasAt(
  there: Pick<There, "start_time">,
  found: Pick<ReadPlan, "start_time">,
): string | null {
  if (!there.start_time || !found.start_time) return null;
  return clock(there.start_time) === clock(found.start_time)
    ? null
    : clock(there.start_time);
}
