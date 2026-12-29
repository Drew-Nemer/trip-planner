type Days = { start_date: string; end_date: string };

const isIn = (day: string, trip: Days) =>
  day >= trip.start_date && day <= trip.end_date;

/** How many plans were on a day of the trip and, with its new days, are not. */
export function countLeftOut(
  plans: { day: string | null }[],
  before: Days,
  after: Days,
): number {
  return plans.filter(
    ({ day }) => day !== null && isIn(day, before) && !isIn(day, after),
  ).length;
}
