import type { Stop } from "@/lib/database.types";
import { formatMonthDay } from "@/lib/dates";

/** The run of days a trip spends at one stop. */
export type Leg = { stop: Stop; from: string; to: string };

/** Stops in the order they are visited. */
export function inOrder(stops: Stop[]): Stop[] {
  return [...stops].sort(
    (a, b) =>
      a.arrive_on.localeCompare(b.arrive_on) ||
      a.created_at.localeCompare(b.created_at),
  );
}

/**
 * Shares a trip's days out between its stops. A stop lasts from the day of
 * arrival until the next stop's arrival, and the first stop also takes any
 * days before it, so a trip with one stop is all that stop however its dates
 * are later changed. Stops with no days of their own are left out.
 */
export function layOutRoute(stops: Stop[], days: string[]): Leg[] {
  const ordered = inOrder(stops);
  if (ordered.length === 0) return [];
  const daysOf = new Map<Stop, string[]>();
  for (const day of [...days].sort()) {
    const stop =
      ordered.findLast((candidate) => candidate.arrive_on <= day) ?? ordered[0];
    daysOf.set(stop, [...(daysOf.get(stop) ?? []), day]);
  }
  return ordered.flatMap((stop) => {
    const own = daysOf.get(stop);
    return own ? { stop, from: own[0], to: own[own.length - 1] } : [];
  });
}

/** The stop a day is spent at, if the trip has any stops. */
export function legOn(legs: Leg[], day: string): Leg | undefined {
  return legs.find((leg) => leg.from <= day && day <= leg.to);
}

type Dates = { start_date: string; end_date: string };

/** Says that a stop outside the trip's days has made the trip longer. */
export function longerWords({ was, is }: { was: Dates; is: Dates }): string {
  return is.end_date === was.end_date
    ? `Trip now starts ${formatMonthDay(is.start_date)}`
    : `Trip now ends ${formatMonthDay(is.end_date)}`;
}
