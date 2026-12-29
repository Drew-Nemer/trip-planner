import { type Look, minutesOf, type Stop } from "@/features/board/stops";
import type { Figure } from "@/features/spaces/avatar";
import type { Activity } from "@/lib/database.types";

export type Walker = {
  id: string;
  name: string;
  figure: Figure | undefined;
  /** For each stop, what they have on there. */
  wears: (string | null)[];
  /** For each stop, the one they are at while the others are there. */
  at: number[];
};

const HOUR = 60;

/** Whether two plans of one day are on at the same time. */
function together(a: Stop, b: Stop): boolean {
  if (a.day !== b.day || !a.time || !b.time) return false;
  if (a.checkOut || b.checkOut) return false;
  const end = (stop: Stop, begins: number) => {
    const until = stop.plan.end_time;
    const ends = until ? minutesOf(until) : begins + HOUR;
    return ends < begins ? ends + 24 * HOUR : ends;
  };
  const [from, since] = [minutesOf(a.time), minutesOf(b.time)];
  return from < end(b, since) && since < end(a, from);
}

/**
 * What someone has on at a plan without a look of its own: what they put on
 * earlier that day, or else will put on next.
 */
function nearestLook(
  stops: Stop[],
  own: (string | null)[],
  place: number,
): string | null {
  const today = (_: string | null, index: number) =>
    stops[index].day === stops[place].day;
  const before = own.slice(0, place);
  const lastOf = (looks: (string | null)[]) => looks.findLast(Boolean) ?? null;
  return (
    lastOf(before.filter(today)) ??
    own.find((look, index) => look && index > place && today(look, index)) ??
    lastOf(before) ??
    own.find(Boolean) ??
    null
  );
}

/**
 * Where someone is while the others are at a stop they don't go to: at their
 * own plan at that time, or else still at the last one they went to that day.
 */
function elsewhere(
  stops: Stop[],
  index: number,
  isTheirs: (stop: Stop) => boolean,
): number {
  const theirs = (other: Stop) =>
    other.day === stops[index].day && isTheirs(other);
  const at = [
    stops.findIndex((other) => theirs(other) && together(stops[index], other)),
    stops.slice(0, index).findLastIndex(theirs),
    stops.findIndex((other, place) => place > index && theirs(other)),
  ].find((place) => place !== -1);
  return at ?? index;
}

/**
 * Where each person is at every stop, and what they have on there. Everyone
 * walks the same road, and stays at their own plan while the others are at
 * one they don't go to.
 */
export function walkersOf(
  people: { id: string; name: string; figure: Figure | undefined }[],
  stops: Stop[],
  /** For each person, their outfit for each stop, if they have one. */
  chosen: Record<string, (string | null)[]>,
  /** Whether a plan is part of someone's day: see `ownDays`. */
  goes: (personId: string, plan: Activity) => boolean,
): Walker[] {
  return people.map((person) => {
    const own = chosen[person.id] ?? [];
    const isTheirs = ({ plan }: Stop) => goes(person.id, plan);
    const at = stops.map((stop, index) =>
      isTheirs(stop) ? index : elsewhere(stops, index, isTheirs),
    );
    return {
      ...person,
      at,
      wears: at.map((place) => own[place] ?? nearestLook(stops, own, place)),
    };
  });
}

/** Everything a look is made of, for whoever wears it. */
export type Looks = Record<string, Look>;
