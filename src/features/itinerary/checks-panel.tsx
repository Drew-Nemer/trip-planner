import { Sheet } from "@/components/sheet";
import { TRIP_CHECKS_ID } from "@/features/navigation/trip-settings";
import type { Trip } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { visitorNow } from "@/lib/visitor-clock";
import { saveActivity } from "./actions";
import { beforeYouGo, firstToCheck } from "./before-you-go";
import { BeforeYouGoList } from "./before-you-go-card";
import { getTripChecks } from "./check-queries";
import { listActivities } from "./queries";

/**
 * What still needs a look before the trip, in the trip's frame for the menu to
 * open. Only until they leave: on the trip itself, a list of what is missing
 * would read as a backlog. Its button carries the number and what the first
 * one is, for the menu: see `thingsToCheck`.
 */
export async function ChecksPanel({
  spaceKey,
  trip,
}: {
  spaceKey: string;
  trip: Trip;
}) {
  const today = (await visitorNow())?.slice(0, 10) ?? null;
  if (today && today >= trip.start_date) return null;
  const [plans, checks] = await Promise.all([
    listActivities(spaceKey, trip.id),
    getTripChecks(spaceKey, trip.id),
  ]);
  const block = beforeYouGo(trip, plans, today, checks);
  if (!block) return null;
  return (
    <Sheet
      title="Things to check"
      triggerId={TRIP_CHECKS_ID}
      triggerClassName="hidden"
      trigger={
        <>
          <span>{block.pressing.length}</span>
          <span>{firstToCheck(block.pressing)}</span>
        </>
      }
    >
      <BeforeYouGoList
        block={block}
        spaceKey={spaceKey}
        tripId={trip.id}
        planHref={routes.trip(spaceKey, trip.id)}
        onAdd={saveActivity.bind(null, spaceKey, trip.id, null)}
        tripMode={trip.travel_mode}
      />
    </Sheet>
  );
}
