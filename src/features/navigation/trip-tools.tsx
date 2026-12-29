"use client";

import {
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Sheet } from "@/components/sheet";
import { type KindChoice, ViewKinds } from "@/features/schedule/view-button";
import { ViewPicture } from "@/features/schedule/view-pictures";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { LookPictures } from "./look-pictures";
import { KeepBookings, KeepPlace, useTripPlace } from "./trip-place";
import {
  type Days,
  type Look,
  type TripSpan,
  tripHref,
  VIEWS,
  type View,
  zoomed,
} from "./trip-views";

const PART =
  "press relative inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-[0.6875rem] text-sm font-semibold whitespace-nowrap after:absolute after:-inset-y-1.5 after:inset-x-0";

/**
 * Path, Calendar and Bookings, one tap apart in the title strip. The one you
 * are in lies on top, and a tap on it opens what else can be changed about it.
 *
 * A phone has room for two: the other look at the days, or beside the
 * bookings the look they were opened from. The panel has all three.
 */
export function TripTools({
  spaceKey,
  tripId,
  look,
  days = "all",
  kinds,
  children,
}: {
  spaceKey: string;
  tripId: string;
  /** Left out on a page that is none of them, which then offers all. */
  look?: View;
  /** How many days this page shows when its address does not say. */
  days?: Days;
  /** The kinds of plan it can be narrowed to; the first shows everything. */
  kinds?: { current: string; choices: KindChoice[] };
  /** What else this look can change: `ViewLayer` rows. */
  children?: ReactNode;
}) {
  const place = useTripPlace(tripId);
  // The one kind showing while the rest is left out. The button wears it, so
  // nobody thinks what is hidden has gone.
  const only = kinds?.choices
    .slice(1)
    .find(({ value }) => value === kinds.current);
  // Bookings says so in the strip itself, "Food only", except on a
  // tablet, where only the button has room for it.
  const isSaid = look === "bookings";
  const left = isSaid
    ? place?.look === "path"
      ? "calendar"
      : "path"
    : "bookings";
  const hrefOf = (view: View) =>
    view === "bookings"
      ? routes.bookings(spaceKey, tripId)
      : tripHref(spaceKey, tripId, { ...(place ?? { days }), look: view });
  return (
    <span
      className="inline-flex shrink-0 items-center rounded-[0.8125rem] border border-foreground/10 bg-foreground/5 p-px"
      data-tour="plan-view"
    >
      {look === "bookings" ? (
        <KeepBookings tripId={tripId} />
      ) : (
        look && (
          <Suspense fallback={null}>
            <KeepPlace tripId={tripId} look={look} days={days} />
          </Suspense>
        )
      )}
      {(Object.keys(VIEWS) as View[]).map((each) => {
        const { label } = VIEWS[each];
        const picture = (
          <span className="grid h-5 w-6.5 place-items-center [&>svg]:size-full">
            <ViewPicture view={each} className="" />
          </span>
        );
        if (each !== look) {
          return (
            <Link
              key={each}
              href={hrefOf(each)}
              aria-label={
                each === "bookings"
                  ? "Show what is booked"
                  : `Show it as a ${label.toLowerCase()}`
              }
              className={cn(
                PART,
                "px-2 text-muted-foreground hover:text-foreground md:px-1.5 xl:px-2.5",
                look && each === left && "max-md:hidden",
              )}
            >
              {picture}
              <span className="max-xl:hidden">{label}</span>
            </Link>
          );
        }
        return (
          <Sheet
            key={each}
            title="View"
            triggerLabel={`${label}${only ? `, only ${only.label}` : ""}. Change what it shows.`}
            triggerClassName={cn(
              PART,
              "border border-foreground/10 bg-popover pr-1 pl-1.5 shadow-sm lg:pr-1.5 lg:pl-2",
              // Opened from Trip, it comes first, as the page it is.
              isSaid && "max-md:order-first",
              only &&
                (isSaid
                  ? "md:max-xl:border-foreground md:max-xl:ring-1 md:max-xl:ring-foreground"
                  : "border-foreground ring-1 ring-foreground"),
            )}
            trigger={
              <>
                {only && (
                  <span
                    className={cn(
                      "grid size-5.5 place-items-center [&>svg]:size-4.5",
                      isSaid && "max-md:hidden xl:hidden",
                    )}
                  >
                    {only.icon}
                  </span>
                )}
                {(!only || isSaid) && (
                  <span className={only ? "md:max-xl:hidden" : "contents"}>
                    {picture}
                  </span>
                )}
                {only && (
                  <span className={cn("max-lg:hidden", isSaid && "xl:hidden")}>
                    {only.label}
                  </span>
                )}
                {(!only || isSaid) && (
                  <span className={only ? "max-xl:hidden" : "max-lg:hidden"}>
                    {label}
                  </span>
                )}
                <ChevronDown
                  className="size-3.5 text-muted-foreground"
                  aria-hidden
                />
              </>
            }
          >
            <div className="md:[&>*:nth-child(2)]:mt-0 md:[&>*:nth-child(2)]:border-t-0 md:[&>*:nth-child(2)]:pt-0">
              <LookPictures look={each} hrefOf={hrefOf} className="md:hidden" />
              {kinds && <ViewKinds {...kinds} />}
              {children}
              <Link
                href={routes.overview(spaceKey, tripId)}
                className="mt-5 flex min-h-12 items-center gap-3 border-t border-border pt-3 text-[15px] font-semibold"
              >
                <LayoutDashboard
                  className="size-5 text-muted-foreground"
                  aria-hidden
                />
                <span className="flex-1">Overview</span>
                <ChevronRight
                  className="size-4 text-muted-foreground"
                  aria-hidden
                />
              </Link>
            </div>
          </Sheet>
        );
      })}
    </span>
  );
}

export type Zoom = {
  spaceKey: string;
  trip: TripSpan;
  look: Look;
  /** How many days are on screen now. */
  days: Days;
  /** For a page that comes closer in place, instead of opening another. */
  onPick?: (days: Days) => void;
};

/**
 * Closer by or further away: one day, a few, or the whole trip. Both looks
 * have the same two buttons, and there are none while a look has one level.
 */
export function ZoomButtons({
  className,
  ...zoom
}: Zoom & { className?: string }) {
  const { look, days, trip } = zoom;
  const closer = zoomed(look, days, trip, "in");
  const further = zoomed(look, days, trip, "out");
  if (closer === null && further === null) return null;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for form fields; these two are links or buttons
    <span
      role="group"
      aria-label="Zoom"
      data-tour="plan-zoom"
      className={cn("inline-flex shrink-0 items-center", className)}
    >
      <ZoomStep {...zoom} to={further} label="Show more days">
        <ZoomOut className="size-5" aria-hidden />
      </ZoomStep>
      <ZoomStep {...zoom} to={closer} label="Show fewer days, closer by">
        <ZoomIn className="size-5" aria-hidden />
      </ZoomStep>
    </span>
  );
}

function ZoomStep({
  spaceKey,
  trip,
  look,
  onPick,
  to,
  label,
  children,
}: Zoom & { to: Days | null; label: string; children: ReactNode }) {
  const place = useTripPlace(trip.id);
  const shared = {
    "aria-label": label,
    className:
      "press grid size-11 cursor-pointer place-items-center rounded-xl hover:bg-accent md:size-10",
  };
  if (to === null) {
    return (
      <span
        aria-hidden
        className="grid size-11 place-items-center opacity-30 md:size-10"
      >
        {children}
      </span>
    );
  }
  return onPick ? (
    <button type="button" onClick={() => onPick(to)} {...shared}>
      {children}
    </button>
  ) : (
    <Link
      href={tripHref(spaceKey, trip.id, { ...place, look, days: to })}
      replace
      scroll={false}
      {...shared}
    >
      {children}
    </Link>
  );
}
