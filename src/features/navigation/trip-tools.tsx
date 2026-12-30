"use client";

import { ZoomIn, ZoomOut } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import {
  type KindChoice,
  ViewButton,
  ViewKinds,
} from "@/features/schedule/view-button";
import { ViewPicture } from "@/features/schedule/view-pictures";
import { daysBetween } from "@/lib/dates";
import { cn } from "@/lib/utils";
import bookings from "./looks/bookings.webp";
import calendar from "./looks/calendar.webp";
import map from "./looks/map.webp";
import path from "./looks/path.webp";
import summary from "./looks/summary.webp";
import { KeepPage, KeepPlace, pickLook, useTripPlace } from "./trip-place";
import {
  type Days,
  isPageView,
  type Look,
  PAGE_VIEWS,
  type TripSpan,
  tripHref,
  VIEWS,
  type View,
  zoomed,
} from "./trip-views";

const PAGES: Record<View, StaticImageData> = {
  summary,
  path,
  calendar,
  map,
  bookings,
};

/**
 * The view button of Trip: Summary, Path, Calendar, Map and Bookings, and under
 * them what else the one you are in can change.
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
  /** Left out on a page that is none of them, which then only offers them. */
  look?: View;
  /** How many days this page shows when its address does not say. */
  days?: Days;
  /** The kinds of plan it can be narrowed to; the first shows everything. */
  kinds?: { current: string; choices: KindChoice[] };
  /** What else this look can change: `ViewLayer` lines. */
  children?: ReactNode;
}) {
  const place = useTripPlace(tripId);
  const hrefOf = (view: View) =>
    isPageView(view)
      ? PAGE_VIEWS[view](spaceKey, tripId)
      : tripHref(spaceKey, tripId, { ...(place ?? { days }), look: view });
  // Bookings says so in the strip itself: "Food only".
  const only =
    look === "bookings"
      ? undefined
      : kinds?.choices.slice(1).find(({ value }) => value === kinds.current);
  return (
    <>
      {look && isPageView(look) && <KeepPage tripId={tripId} page={look} />}
      {look && !isPageView(look) && (
        <Suspense fallback={null}>
          <KeepPlace tripId={tripId} look={look} days={days} />
        </Suspense>
      )}
      <ViewButton
        tour="plan-view"
        current={look}
        only={only}
        choices={(Object.keys(VIEWS) as View[]).map((view) => ({
          value: view,
          label: VIEWS[view].label,
          picture: <ViewPicture view={view} className="" />,
          page: <Image src={PAGES[view]} alt="" unoptimized />,
          href: hrefOf(view),
          push: true,
          onPick: isPageView(view) ? undefined : () => pickLook(view),
        }))}
      >
        {kinds && <ViewKinds {...kinds} />}
        {children}
      </ViewButton>
    </>
  );
}

export type Zoom = {
  spaceKey: string;
  trip: TripSpan;
  look: Look;
  /** How many days are on screen now. */
  days: Days;
  /** How close it can come here, where that differs from the look's own. */
  levels?: Days[];
  /** For a page that comes closer in place, instead of opening another. */
  onPick?: (days: Days) => void;
};

/** "8 days", or "1 day": how much of the trip is on screen. */
export function zoomWords({ days, trip }: Pick<Zoom, "days" | "trip">) {
  const length = daysBetween(trip.start_date, trip.end_date) + 1;
  const shown = days === "all" ? length : Math.min(days, length);
  return `${shown} ${shown === 1 ? "day" : "days"}`;
}

/**
 * Closer by or further away: one day, a few, or the whole trip. All looks
 * have the same two buttons, and there are none while a look has one level.
 */
export function ZoomButtons({
  className,
  between,
  ...zoom
}: Zoom & {
  className?: string;
  /** How much is shown, in words between the two: "8 days". */
  between?: ReactNode;
}) {
  const { look, days, trip, levels } = zoom;
  const closer = zoomed(look, days, trip, "in", levels);
  const further = zoomed(look, days, trip, "out", levels);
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
      {between}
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
