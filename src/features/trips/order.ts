/**
 * Trips as a person looks for them: the one under way or coming up, then the
 * later ones, soonest first, with the past ones apart, latest first. Expects
 * the trips soonest first. Until the day is known nothing counts as past.
 */
export function sortTrips<T extends { end_date: string }>(
  trips: T[],
  today: string | null,
): { next: T | undefined; later: T[]; past: T[] } {
  const isPast = (trip: T) => today !== null && trip.end_date < today;
  const [next, ...later] = trips.filter((trip) => !isPast(trip));
  return { next, later, past: trips.filter(isPast).reverse() };
}
