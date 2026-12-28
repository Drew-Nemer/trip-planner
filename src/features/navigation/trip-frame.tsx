import type { ReactNode } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { Sheet } from "@/components/sheet";
import { getOutfitLinks } from "@/features/outfits/queries";
import { petsInUse } from "@/features/pets/queries";
import { listStops } from "@/features/stops/queries";
import { layOutRoute } from "@/features/stops/route";
import { StopsStrip } from "@/features/stops/stops-strip";
import { setTripTravelMode } from "@/features/travel/actions";
import { TripModeSelect } from "@/features/travel/trip-mode-select";
import { deleteTrip, updateTrip } from "@/features/trips/actions";
import { getTrip } from "@/features/trips/queries";
import { TripForm } from "@/features/trips/trip-form";
import { eachDay } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { listTripLinks } from "./queries";
import { TripNav } from "./trip-nav";
import { TRIP_SETTINGS_ID } from "./trip-settings";

/**
 * The frame around every area of a trip: the navigation, which sits at the
 * bottom of a phone and in one bar at the top of anything wider. Each page
 * puts its own `TitleBar` in place. A page fills a reading-width column
 * unless its outermost element is marked `data-wide`, which lets it spread
 * into columns, and into more of them on a large screen.
 */
export async function TripFrame({
  spaceKey,
  tripId,
  edge = false,
  children,
}: {
  spaceKey: string;
  tripId: string;
  /**
   * For a page that is a scene and runs to the edges of the screen, under
   * the bars. It keeps its own words between `--frame-top` and
   * `--frame-bottom`, where the bars end.
   */
  edge?: boolean;
  children: ReactNode;
}) {
  const [trip, stops, trips, hasPets, looks] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listTripLinks(spaceKey),
    petsInUse(spaceKey),
    getOutfitLinks(spaceKey, tripId),
  ]);
  // The figure needs an outfit to dress. Without one, the way in is naming one.
  const firstOutfit = looks.outfits[0];
  const dressHref = firstOutfit
    ? routes.outfit(spaceKey, tripId, firstOutfit.id)
    : routes.outfits(spaceKey, tripId);

  return (
    <div
      data-edge={edge ? "" : undefined}
      className={`group/trip flex min-w-0 flex-1 flex-col ${edge ? "" : "pb-28 md:pb-10"}`}
    >
      <TripNav
        spaceKey={spaceKey}
        tripId={trip.id}
        tripName={trip.name}
        trips={trips}
        hasPets={hasPets}
        dressHref={dressHref}
      />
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
        <div className="mb-5 space-y-4 border-b border-border pb-5">
          <div>
            <h3 className="field-label">Stops</h3>
            <StopsStrip
              trip={trip}
              stops={stops}
              legs={layOutRoute(stops, eachDay(trip.start_date, trip.end_date))}
              spaceKey={spaceKey}
            />
          </div>
          <div>
            <h3 className="field-label">Getting around</h3>
            <TripModeSelect
              mode={trip.travel_mode}
              onChange={setTripTravelMode.bind(null, spaceKey, trip.id)}
            />
          </div>
        </div>
        <TripForm
          action={updateTrip.bind(null, spaceKey, trip.id)}
          trip={trip}
          submitLabel="Save"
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
      {edge ? (
        <main className="flex min-w-0 flex-1 flex-col">{children}</main>
      ) : (
        <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-[calc(0.625rem+var(--safe-top))] md:pt-[calc(5.75rem+var(--safe-top))] lg:px-6 2xl:max-w-7xl [&>*:not([data-wide])]:max-w-2xl">
          {children}
        </main>
      )}
    </div>
  );
}
