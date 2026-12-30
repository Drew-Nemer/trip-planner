import { type ReactNode, Suspense } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { PackingTone } from "@/components/kit/day";
import { Sheet } from "@/components/sheet";
import { AddHost } from "@/features/add-plan/add-host";
import { AddPanelFor } from "@/features/add-plan/add-panel-for";
import { ChecksPanel } from "@/features/itinerary/checks-panel";
import { listActivities } from "@/features/itinerary/queries";
import { getOutfitLinks } from "@/features/outfits/queries";
import { forLeg, legOf } from "@/features/packing/leg";
import { listTicks } from "@/features/packing/queries";
import { isWearing, wornThere } from "@/features/packing/wearing";
import { getMe } from "@/features/spaces/me";
import { listStops } from "@/features/stops/queries";
import { layOutRoute } from "@/features/stops/route";
import { StopsStrip } from "@/features/stops/stops-strip";
import { RememberTrip } from "@/features/support/seen-trip";
import { setTripTravelMode } from "@/features/travel/actions";
import { TripModeSelect } from "@/features/travel/trip-mode-select";
import { deleteTrip } from "@/features/trips/actions";
import { EditTrip } from "@/features/trips/edit-trip";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { tripMenu } from "./queries";
import { RememberPage } from "./reopen-app";
import { TripNav } from "./trip-nav";
import { StartWith } from "./trip-place";
import { TRIP_SETTINGS_ID } from "./trip-settings";

/**
 * The frame around a trip: the navigation, which sits at the bottom of a
 * phone and in one bar at the top of anything wider, and the trip's settings.
 * It stays while the pages inside it change. A page sits in a `TripPage` and
 * puts its own `TitleBar` in place.
 */
export async function TripFrame({
  spaceKey,
  tripId,
  children,
}: {
  spaceKey: string;
  tripId: string;
  children: ReactNode;
}) {
  const [trip, stops, ticks, plans, looks, menu] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listTicks(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    tripMenu(spaceKey, tripId),
  ]);

  const leg = legOf(trip);
  const worn = new Set(leg === "out" ? wornThere(trip, plans, looks) : []);
  const things = forLeg(ticks, leg).filter((item) => !isWearing(item, worn));

  return (
    <PackingTone trip={trip}>
      <div className="group/trip flex min-w-0 flex-1 flex-col">
        <RememberTrip
          tripId={tripId}
          name={trip.name}
          start_date={trip.start_date}
          end_date={trip.end_date}
        />
        <TripNav trip={trip} things={things} leg={leg} {...menu} />
        <Suspense fallback={null}>
          <RememberPage spaceKey={spaceKey} tripId={tripId} />
        </Suspense>
        <Suspense fallback={null}>
          <StartWithMe spaceKey={spaceKey} tripId={tripId} />
        </Suspense>
        {/* Opened from the menus; the trip is renamed here and nowhere else. */}
        <Sheet
          title="Trip settings"
          triggerId={TRIP_SETTINGS_ID}
          triggerLabel="Trip settings"
          triggerClassName="hidden"
          trigger={null}
        >
          {/* Set once for a trip, and saved on the pick, so they stand apart
            from the form and its Save button. */}
          <div className="mb-4 -mt-2 border-b border-border">
            <StopsStrip
              trip={trip}
              stops={stops}
              legs={layOutRoute(stops, eachDay(trip.start_date, trip.end_date))}
              spaceKey={spaceKey}
            />
            <div className="border-t border-border">
              <TripModeSelect
                mode={trip.travel_mode}
                onChange={setTripTravelMode.bind(null, spaceKey, trip.id)}
              />
            </div>
          </div>
          <EditTrip
            spaceKey={spaceKey}
            trip={trip}
            footer={
              <ConfirmButton
                action={deleteTrip.bind(null, spaceKey, trip.id)}
                confirmLabel="Delete everything in it"
                pendingLabel="Deleting…"
                careful
              >
                Delete trip
              </ConfirmButton>
            }
          />
        </Sheet>
        <Suspense fallback={null}>
          <ChecksPanel spaceKey={spaceKey} trip={trip} />
        </Suspense>
        <AddHost
          tripId={tripId}
          panel={
            <Suspense fallback={null}>
              <AddPanelFor spaceKey={spaceKey} tripId={tripId} />
            </Suspense>
          }
        >
          {children}
        </AddHost>
      </div>
    </PackingTone>
  );
}

/** Whoever this device belongs to sees their own things first. */
async function StartWithMe({
  spaceKey,
  tripId,
}: {
  spaceKey: string;
  tripId: string;
}) {
  const me = await getMe(spaceKey);
  return me && <StartWith tripId={tripId} who={me.id} />;
}

/**
 * Where a page's own content goes. It fills a reading-width column unless its
 * outermost element is marked `data-wide`, which lets it spread into columns,
 * and into more of them on a large screen.
 */
export function TripPage({
  edge = false,
  children,
}: {
  /**
   * For a page that is a scene and runs to the edges of the screen, under
   * the bars. It keeps its own words between `--frame-top` and
   * `--frame-bottom`, where the bars end.
   */
  edge?: boolean;
  children: ReactNode;
}) {
  return edge ? (
    <main data-edge className="group/page flex min-w-0 flex-1 flex-col">
      {children}
    </main>
  ) : (
    <main className="group/page mx-auto w-full max-w-5xl flex-1 px-5 pt-[calc(0.625rem+var(--safe-top))] pb-[calc(var(--frame-bottom)+4.25rem)] md:pt-[calc(5.75rem+var(--safe-top))] md:pb-10 lg:px-6 2xl:max-w-7xl [&>*:not([data-wide])]:max-w-2xl">
      {children}
    </main>
  );
}
