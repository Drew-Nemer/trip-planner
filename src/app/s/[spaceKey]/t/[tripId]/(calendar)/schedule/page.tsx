import type { Metadata } from "next";
import { AddAnything } from "@/features/add-plan/add-anything";
import { TripTools } from "@/features/navigation/trip-tools";
import { readDay, readDays } from "@/features/navigation/trip-views";
import { StillToSettle } from "@/features/next-step/still-to-settle";
import { OpenAsked } from "@/features/plan-panel/open-asked";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { TripCalendar } from "@/features/schedule/trip-calendar";
import { OutfitsLayer } from "@/features/schedule/view-button";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Calendar" };

/** The trip's calendar, from three days side by side to the whole trip. */
export default async function SchedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{
    days?: string;
    day?: string;
    /** What older links say instead of `days` and `day`. */
    view?: string;
    from?: string;
    who?: string;
    outfits?: string;
  }>;
}) {
  const { spaceKey, tripId } = await params;
  const query = await searchParams;
  const withLooks = query.outfits !== "off";
  const days = readDays(query.days, query.view) ?? "all";
  const day = readDay(query.day ?? query.from);

  const search = new URLSearchParams();
  if (query.days) search.set("days", query.days);
  if (withLooks) search.set("outfits", "off");
  const flipped = `${routes.schedule(spaceKey, tripId)}?${search}`;

  return (
    <PlanPanels spaceKey={spaceKey} tripId={tripId}>
      <OpenAsked />
      <TripCalendar
        spaceKey={spaceKey}
        tripId={tripId}
        days={days}
        day={day}
        who={query.who}
        withLooks={withLooks}
        tools={
          <TripTools
            spaceKey={spaceKey}
            tripId={tripId}
            look="calendar"
            days="all"
            swipes
          >
            <OutfitsLayer on={withLooks} href={flipped} />
          </TripTools>
        }
        notice={<StillToSettle spaceKey={spaceKey} tripId={tripId} />}
        add={<AddAnything page="trip" day={day} />}
      />
    </PlanPanels>
  );
}
