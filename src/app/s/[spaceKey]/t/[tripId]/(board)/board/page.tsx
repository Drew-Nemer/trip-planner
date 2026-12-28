import type { Metadata } from "next";
import { Board } from "@/features/board/board";
import { looksOf, stopsOf, whoWalks } from "@/features/board/stops";
import { AddPlan, addingTo } from "@/features/itinerary/add-plan";
import { buildItinerary } from "@/features/itinerary/days";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { listPackingItems } from "@/features/packing/queries";
import { sceneryFor } from "@/features/pictures/scenery";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { PlanViewSwitch } from "@/features/schedule/toolbar";
import { figureOf } from "@/features/spaces/avatar";
import { listPeople } from "@/features/spaces/queries";
import { listStops } from "@/features/stops/queries";
import { getPlanTimings } from "@/features/travel/queries";
import { getTrip } from "@/features/trips/queries";
import { routes } from "@/lib/routes";
import { visitorNow } from "@/lib/visitor-clock";

export const metadata: Metadata = { title: "Trip" };

type Props = { params: Promise<{ spaceKey: string; tripId: string }> };

export default async function BoardPage({ params }: Props) {
  const { spaceKey, tripId } = await params;
  const calendar = routes.schedule(spaceKey, tripId);
  return (
    <>
      <TitleBar
        spaceKey={spaceKey}
        tripId={tripId}
        tools={
          <PlanViewSwitch
            current="board"
            listHref={routes.trip(spaceKey, tripId)}
            boardHref={routes.board(spaceKey, tripId)}
            viewHref={(view) => `${calendar}?view=${view}`}
          />
        }
        add={<AddPlan spaceKey={spaceKey} tripId={tripId} />}
      />
      <PlanPanels spaceKey={spaceKey} tripId={tripId}>
        <TripBoard params={params} />
      </PlanPanels>
    </>
  );
}

async function TripBoard({ params }: Props) {
  const { spaceKey, tripId } = await params;
  const [trip, places, activities, links, items, people, adding, timings, now] =
    await Promise.all([
      getTrip(spaceKey, tripId),
      listStops(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      getOutfitLinks(spaceKey, tripId),
      listPackingItems(spaceKey, tripId),
      listPeople(spaceKey),
      addingTo(spaceKey, tripId),
      getPlanTimings(spaceKey, tripId),
      visitorNow(),
    ]);
  const outfits = buildOutfitViews(links, items, activities);
  const who = whoWalks(people, outfits);
  const days = stopsOf(buildItinerary(trip, activities), outfits, who);
  const [scene] = sceneryFor({
    places: [trip.name, ...places.map(({ place }) => place)],
    plans: activities,
  });
  return (
    <Board
      days={days}
      looks={looksOf(outfits, (id) => routes.outfit(spaceKey, tripId, id))}
      who={{
        name: who?.name ?? null,
        figure: who ? figureOf(who.avatar) : undefined,
      }}
      scene={scene}
      nowOnServer={now}
      adding={adding}
      dayHrefs={Object.fromEntries(
        days.map(({ day }) => [
          day,
          `${routes.schedule(spaceKey, tripId)}?view=day&from=${day}`,
        ]),
      )}
      leaveBy={Object.fromEntries(
        [...timings].flatMap(([id, { leaveBy }]) =>
          leaveBy ? [[id, leaveBy]] : [],
        ),
      )}
    />
  );
}
