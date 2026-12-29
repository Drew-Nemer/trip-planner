import { type Look, minutesOf, type Stop } from "@/features/board/stops";
import type { Figure } from "@/features/spaces/avatar";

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
 * Where each person is at every stop. A plan does not say who comes along, so
 * this reads it from the clothes: of two plans at the same time, each goes to
 * the one they have an outfit for. Everything else they do together.
 */
export function walkersOf(
  people: { id: string; name: string; figure: Figure | undefined }[],
  stops: Stop[],
  /** For each person, their outfit for each stop, if they have one. */
  chosen: Record<string, (string | null)[]>,
): Walker[] {
  return people.map((person) => {
    const own = chosen[person.id] ?? [];
    const others = people.filter(({ id }) => id !== person.id);
    const at = stops.map((stop, index) => {
      const elsewhere = stops.findIndex(
        (other, place) =>
          place !== index && own[place] && together(stop, other),
      );
      const theirs = others.some(({ id }) => chosen[id]?.[index]);
      return !own[index] && theirs && elsewhere !== -1 ? elsewhere : index;
    });
    return {
      ...person,
      at,
      wears: at.map((place) => own[place] ?? nearestLook(stops, own, place)),
    };
  });
}

/** Everything a look is made of, for whoever wears it. */
export type Looks = Record<string, Look>;
