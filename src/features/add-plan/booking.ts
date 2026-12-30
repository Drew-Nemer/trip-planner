import type { ReadPlan } from "@/features/confirmations/read";
import { DAY_MINUTES, toClock, toMinutes } from "@/features/itinerary/slots";
import { categoryFor, type Draft, kindOf, type Picks } from "./draft";

/** What a booking says, as if it had been picked by hand. */
export function picksFrom(booking: ReadPlan, near: string): Picks {
  const { start_time, end_time, category } = booking;
  const length =
    start_time && end_time && category !== "lodging"
      ? toMinutes(end_time) - toMinutes(start_time)
      : null;
  return {
    kind: kindOf(category),
    day: booking.day ?? near,
    when: start_time ? { at: toMinutes(start_time) } : null,
    length: length !== null && length < 0 ? length + DAY_MINUTES : length,
    until: booking.end_day,
  };
}

/** The booking as it stands in the panel. Its name is not read for a time. */
export function bookedDraft(
  booking: ReadPlan,
  title: string,
  picks: Picks,
): Draft {
  const category = categoryFor(picks.kind, booking.category);
  const when = picks.when ?? null;
  const day = picks.day ?? null;
  const until = category === "lodging" ? (picks.until ?? null) : null;
  return {
    title: title.trim(),
    kind: kindOf(category),
    category,
    status: "booked",
    day,
    when,
    length: when && "at" in when ? (picks.length ?? null) : null,
    isLengthSaid: true,
    until: until && day && until > day ? until : null,
    out: null,
    open: [],
    travelMode: null,
    // It has an address of its own, or none that is known.
    goesTo: null,
    place: null,
    outside: null,
    // Its number and the rest are kept from the booking itself.
    isDayOpen: false,
    note: null,
    arrives: null,
  };
}

/** The booking with what was changed in the panel, ready to save. */
export function bookingFrom(booking: ReadPlan, draft: Draft): ReadPlan {
  const { start_time, end_time } = clockOf(draft);
  const stays = draft.category === "lodging";
  return {
    ...booking,
    title: draft.title || booking.title,
    category: draft.category,
    day: draft.day,
    start_time,
    // A stay's second time is when they check out, days later.
    end_time: stays ? booking.end_time : end_time,
    end_day: stays ? draft.until : booking.end_day,
  };
}

/** A draft's times as they are saved. */
export function clockOf({ when, length }: Pick<Draft, "when" | "length">) {
  const at = when && "at" in when ? when.at : null;
  return {
    start_time: at === null ? null : toClock(at),
    end_time: at === null || !length ? null : toClock(at + length),
  };
}
