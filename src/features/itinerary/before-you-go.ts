/**
 * What the "Before you go" block says and lists, worked out from the trip
 * check. Kept apart from the drawing so it can be tested without a page.
 */
import type { Activity, Trip } from "@/lib/database.types";
import { formatShortDay } from "@/lib/dates";
import { finding } from "./finding";
import { checkTrip, type TripFinding } from "./trip-check";

export type BeforeYouGo = {
  /** The one line that shows while the block is folded. */
  line: string;
  /** Things that need doing or a second look, most pressing first. */
  pressing: TripFinding[];
  /** Good to know, and fine to leave as they are. */
  notes: TripFinding[];
  /** What somebody has looked at and said is fine. */
  fine: TripFinding[];
};

/**
 * Several plans past one end of the trip are one thing to look at: most
 * likely the trip got shorter, and not every plan is wrong by itself.
 */
function together(
  findings: TripFinding[],
  trip: Pick<Trip, "start_date" | "end_date">,
): TripFinding[] {
  const sides = [
    {
      isOn: (day: string) => day < trip.start_date,
      when: "before the trip starts",
      edge: trip.start_date,
    },
    {
      isOn: (day: string) => day > trip.end_date,
      when: "after the trip ends",
      edge: trip.end_date,
    },
  ];
  return sides.reduce((rows, { isOn, when, edge }) => {
    const out = rows.filter(
      ({ kind, day }) => kind === "outside" && day !== null && isOn(day),
    );
    if (out.length < 2) return rows;
    const covers = out.map(({ key }) => key);
    const one: TripFinding = {
      ...finding("outside", {
        day: out[0].day,
        text: `${out.length} plans are ${when} on ${formatShortDay(edge)}.`,
        short: `${out.length} plans are ${when}`,
        detail: `${edge === trip.end_date ? "It ends" : "It starts"} ${formatShortDay(edge)}`,
        key: covers.join(),
      }),
      planIds: out.flatMap(({ planIds }) => planIds),
      covers,
    };
    return rows.flatMap((row) =>
      row === out[0] ? [one] : out.includes(row) ? [] : [row],
    );
  }, findings);
}

/**
 * The block for a trip on a given day, or null when there is nothing to say:
 * no firm plans yet, or the trip is over. `today` is null while the page is
 * drawn on the server, which does not know the traveller's date; every day of
 * the trip is read then.
 */
export function beforeYouGo(
  trip: Pick<Trip, "start_date" | "end_date">,
  activities: Activity[],
  today: string | null,
  /** The trip read through already, with all that the app knows about it. */
  checks: { findings: TripFinding[]; fine: TripFinding[] } = {
    findings: checkTrip(trip, activities, { from: today ?? undefined }),
    fine: [],
  },
): BeforeYouGo | null {
  if (today !== null && today > trip.end_date) return null;
  const firm = activities.some(
    (plan) => plan.status !== "idea" && plan.status !== "skipped",
  );
  if (!firm) return null;

  const findings = together(checks.findings, trip);
  const fine = together(checks.fine, trip);
  const pressing = findings.filter((finding) => finding.weight !== "note");
  const notes = findings.filter((finding) => finding.weight === "note");

  // Once the trip has started, "before you go" is behind them.
  const underWay = today !== null && today >= trip.start_date;
  const when = underWay ? "" : " before you go";
  const line =
    pressing.length === 0
      ? "Nothing needs fixing"
      : `${pressing.length} ${pressing.length === 1 ? "thing" : "things"} to check${when}`;
  return { line, pressing, notes, fine };
}
