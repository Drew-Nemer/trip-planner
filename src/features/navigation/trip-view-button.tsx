import type { ReactNode } from "react";
import { AREA_ICONS } from "@/components/icons";
import { ViewButton, ViewLayer } from "@/features/schedule/view-button";
import { ViewPicture } from "@/features/schedule/view-pictures";
import { KeepView } from "./last-view";
import { TRIP_VIEW_VALUES, TRIP_VIEWS, type TripView } from "./trip-views";

/**
 * Trip's one View button, the same on every page that is a view of the trip:
 * a picture of each view, then what else this one can change. It also keeps
 * the view, so that Trip opens it next time.
 */
export function TripViewButton({
  spaceKey,
  tripId,
  current,
  days,
  outfits,
  children,
}: {
  spaceKey: string;
  tripId: string;
  current: TripView;
  /** How many days the calendar shows, to be kept with it. */
  days?: string;
  /** Whether outfits are laid over the plans, and the link that flips it. */
  outfits?: { on: boolean; href: string };
  /** What only this view can change, such as which kinds of plan it lists. */
  children?: ReactNode;
}) {
  const Hanger = AREA_ICONS.outfits;
  // The two views that can show outfits hand the choice on to each other.
  const kept = outfits && !outfits.on ? "?outfits=off" : "";
  return (
    <>
      <KeepView view={days ? `${current}:${days}` : current} />
      <ViewButton
        tour="plan-view"
        current={current}
        choices={TRIP_VIEW_VALUES.map((view) => ({
          value: view,
          label: TRIP_VIEWS[view].label,
          href:
            TRIP_VIEWS[view].href(spaceKey, tripId) +
            (view === "list" || view === "calendar" ? kept : ""),
          push: true,
          picture: <ViewPicture view={view} className="" />,
        }))}
      >
        {children}
        {outfits && (
          <ViewLayer
            icon={<Hanger aria-hidden />}
            label="Outfits"
            {...outfits}
          />
        )}
      </ViewButton>
    </>
  );
}
