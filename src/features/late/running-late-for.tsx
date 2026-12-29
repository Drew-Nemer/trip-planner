import "server-only";
import { Suspense } from "react";
import { getTripTimes } from "@/features/itinerary/check-queries";
import { DAY_MINUTES, dayStart } from "@/features/itinerary/slots";
import { visitorNow } from "@/lib/visitor-clock";
import { lateStops } from "./late";
import { RunningLate } from "./running-late";

/**
 * "Running late?" for a page that shows today. It is only there while being
 * late can be about something: at a plan or on the way to one, with more to
 * come. Draws nothing on any other day, so a page can always hold it. `short`
 * is for a page with little room beside it on a phone.
 */
export function RunningLateFor(page: {
  spaceKey: string;
  tripId: string;
  short?: boolean;
}) {
  return (
    <Suspense>
      <Loaded {...page} />
    </Suspense>
  );
}

async function Loaded({
  spaceKey,
  tripId,
  short,
}: {
  spaceKey: string;
  tripId: string;
  short?: boolean;
}) {
  const [{ activities, known, goers, people }, now] = await Promise.all([
    getTripTimes(spaceKey, tripId),
    visitorNow(),
  ]);
  if (!now) return null;
  // Yesterday may run past midnight, and the page may stay open until then.
  const today = dayStart(now.slice(0, 10));
  const stops = lateStops(activities, { ...known, goers }).filter(
    ({ start }) =>
      start >= today - DAY_MINUTES && start < today + 2 * DAY_MINUTES,
  );
  if (stops.length === 0) return null;
  return (
    <RunningLate
      spaceKey={spaceKey}
      tripId={tripId}
      short={short}
      stops={stops}
      people={people.map(({ id, name }) => ({ id, name }))}
      nowOnServer={now}
    />
  );
}
