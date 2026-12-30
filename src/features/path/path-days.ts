import type { Stop } from "@/features/board/stops";

export type PathDay = {
  day: string;
  /** Which of the trip's places the day is spent in, or arrives at. */
  place: number;
  stops: Stop[];
};

/** A plan that is on the way somewhere, not the end of a stay. */
export const isRide = ({ plan, checkOut }: Stop) =>
  plan.category === "travel" && !checkOut;

/**
 * She has left a stay by the time she sets off for the next place, also when
 * its last hour to check out is later than that.
 */
function leavingFirst(stops: Stop[]): Stop[] {
  const ride = stops.findIndex(isRide);
  const late = stops.filter(
    ({ checkOut }, index) => checkOut && ride !== -1 && index > ride,
  );
  if (!late.length) return stops;
  const { time } = stops[ride];
  return [
    ...stops.slice(0, ride),
    ...late.map((stop) => ({ ...stop, time })),
    ...stops.slice(ride).filter((stop) => !late.includes(stop)),
  ];
}

/** Each day with the place it belongs to. */
export function pathDays(
  days: { day: string; stops: Stop[] }[],
  places: { from: string; to: string }[],
): PathDay[] {
  let before: number | null = null;
  return days.map(({ day, stops }) => {
    const found = places.findIndex(({ from, to }) => from <= day && day <= to);
    const place: number = found === -1 ? (before ?? 0) : found;
    const arrives = before !== null && place !== before;
    before = place;
    return { day, place, stops: arrives ? leavingFirst(stops) : stops };
  });
}

/**
 * The day one is looking at while they stand at `at`. Where the path opened,
 * that is the day it opened on, also when nothing is planned on that day and
 * they stand at the next plan.
 */
export function dayStoodOn(
  stops: Stop[],
  at: number,
  opened: { at: number; on?: string },
): string | undefined {
  if (at === opened.at && opened.on) return opened.on;
  return stops[Math.round(at)]?.day;
}
