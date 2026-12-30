import type { Metadata } from "next";
import { AddAnything } from "@/features/add-plan/add-anything";
import { getTripChecks } from "@/features/itinerary/check-queries";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { TripTools } from "@/features/navigation/trip-tools";
import { landsOf, sceneOfWhole } from "@/features/pictures/lands";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { listPeople } from "@/features/spaces/queries";
import { allStillOpen } from "@/features/still-open/open";
import { listStops } from "@/features/stops/queries";
import { layOutRoute } from "@/features/stops/route";
import { SUMMARY_PLACE, SUMMARY_SHEET } from "@/features/summary/sheet";
import { summaryOf } from "@/features/summary/summary";
import { SummaryList } from "@/features/summary/summary-list";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { visitorNow } from "@/lib/visitor-clock";

export const metadata: Metadata = { title: "Summary" };

/** The whole trip in half a minute, and what is still open in it. */
export default async function SummaryPage({
  params,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
}) {
  const { spaceKey, tripId } = await params;
  const [trip, plans, stops, people, { findings, fine }, now] =
    await Promise.all([
      getTrip(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      listStops(spaceKey, tripId),
      listPeople(spaceKey),
      getTripChecks(spaceKey, tripId),
      visitorNow(),
    ]);
  const legs = layOutRoute(stops, eachDay(trip.start_date, trip.end_date));
  const lines = summaryOf({
    trip,
    places: legs.map(({ stop, from, to }) => ({ name: stop.place, from, to })),
    plans,
    fine,
  });
  const scene = sceneOfWhole(landsOf({ trip, stops, plans }));

  return (
    <>
      <TitleBar
        spaceKey={spaceKey}
        tripId={tripId}
        tools={<TripTools spaceKey={spaceKey} tripId={tripId} look="summary" />}
        add={<AddAnything page="trip" />}
      />
      <div aria-hidden className="pointer-events-none fixed inset-0">
        <SceneryPicture scene={scene} />
      </div>
      <PlanPanels spaceKey={spaceKey} tripId={tripId}>
        <section aria-label="The whole trip" className={SUMMARY_PLACE}>
          <div className={SUMMARY_SHEET}>
            <SummaryList
              tripId={tripId}
              lines={lines}
              open={allStillOpen(findings, plans)}
              people={people}
              start={trip.start_date}
              nowOnServer={now}
            />
          </div>
        </section>
      </PlanPanels>
    </>
  );
}
