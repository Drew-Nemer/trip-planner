import type { Metadata } from "next";
import { getShownTimings } from "@/features/itinerary/shown-timings";
import { loadTravellers, shapesFor, sunOver } from "@/features/map/load-map";
import { TripMap } from "@/features/map/trip-map";
import { tripMenu } from "@/features/navigation/queries";
import { StillToSettle } from "@/features/next-step/still-to-settle";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { getTrip } from "@/features/trips/queries";
import { visitorNow } from "@/lib/visitor-clock";

export const metadata: Metadata = { title: "Map" };

type Props = {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{ days?: string; day?: string }>;
};

export default async function MapPage({ params, searchParams }: Props) {
  const { spaceKey, tripId } = await params;
  return (
    <PlanPanels spaceKey={spaceKey} tripId={tripId}>
      <OnMap params={params} searchParams={searchParams} />
    </PlanPanels>
  );
}

async function OnMap({ params, searchParams }: Props) {
  const { spaceKey, tripId } = await params;
  const { days, day } = await searchParams;
  const [trip, { travellers, looks }, timings, menu, now] = await Promise.all([
    getTrip(spaceKey, tripId),
    loadTravellers(spaceKey, tripId),
    getShownTimings(spaceKey, tripId),
    tripMenu(spaceKey, tripId),
    visitorNow(),
  ]);
  const [roads, suns] = await Promise.all([
    shapesFor(spaceKey, travellers),
    sunOver(travellers[0].days),
  ]);
  return (
    <TripMap
      spaceKey={spaceKey}
      trip={trip}
      menu={menu}
      notice={<StillToSettle spaceKey={spaceKey} tripId={tripId} />}
      travellers={travellers}
      looks={looks}
      roads={roads}
      suns={suns}
      timings={timings}
      asks={{ days, day }}
      nowOnServer={now}
    />
  );
}
