import type { TripLink } from "./queries";

/** How many trips a menu lists before pointing at the full page. */
const SHOWN = 3;

/**
 * The few trips worth a place in a menu: the open one, then the ones under
 * way or coming up, soonest first, then the most recent past ones. Expects
 * the trips soonest first.
 */
export function nearTrips(
  trips: TripLink[],
  openId: string,
  today: string | null,
): TripLink[] {
  const others = trips.filter((trip) => trip.id !== openId);
  const ahead = others.filter((trip) => !today || trip.end_date >= today);
  const past = others.filter((trip) => today && trip.end_date < today);
  return [
    ...trips.filter((trip) => trip.id === openId),
    ...ahead,
    ...past.reverse(),
  ].slice(0, SHOWN);
}
