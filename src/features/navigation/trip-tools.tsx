"use client";

import { ChevronDown, LayoutDashboard, ZoomIn, ZoomOut } from "lucide-react";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import {
  type KindChoice,
  ViewKinds,
  ViewLine,
  ViewMenu,
} from "@/features/schedule/view-button";
import { ViewPicture } from "@/features/schedule/view-pictures";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { KeepPlace, useTripPlace } from "./trip-place";
import {
  type Days,
  LOOKS,
  type Look,
  type TripSpan,
  tripHref,
  zoomed,
} from "./trip-views";

const PART =
  "press relative inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-[0.6875rem] text-sm font-semibold whitespace-nowrap after:absolute after:-inset-y-1.5 after:inset-x-0";

/**
 * Path and Calendar, one tap apart in the title strip. The one you are in
 * lies on top, and opens what else can be changed about it, if anything.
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
  /** Left out on a page that is neither, which then offers both. */
  look?: Look;
  /** How many days this page shows when its address does not say. */
  days?: Days;
  /** The kinds of plan it can be narrowed to; the first shows everything. */
  kinds?: { current: string; choices: KindChoice[] };
  /** What else this look can change: `ViewLayer` lines. */
  children?: ReactNode;
}) {
  const place = useTripPlace(tripId);
  // The one kind showing while the rest is left out. The button wears it, so
  // nobody thinks what is hidden has gone.
  const only = kinds?.choices
    .slice(1)
    .find(({ value }) => value === kinds.current);
  return (
    <span
      className="inline-flex shrink-0 items-center rounded-[0.8125rem] border border-foreground/10 bg-foreground/5 p-px"
      data-tour="plan-view"
    >
      {look && (
        <Suspense fallback={null}>
          <KeepPlace tripId={tripId} look={look} days={days} />
        </Suspense>
      )}
      {(Object.keys(LOOKS) as Look[]).map((each) => {
        const { label } = LOOKS[each];
        const picture = (
          <span className="grid h-5 w-6.5 place-items-center [&>svg]:size-full">
            <ViewPicture view={each} className="" />
          </span>
        );
        if (each !== look) {
          return (
            <Link
              key={each}
              href={tripHref(spaceKey, tripId, {
                ...(place ?? { days }),
                look: each,
              })}
              aria-label={`Show it as a ${label.toLowerCase()}`}
              className={`${PART} px-1.5 text-muted-foreground hover:text-foreground xl:px-2.5`}
            >
              {picture}
              <span className="max-xl:hidden">{label}</span>
            </Link>
          );
        }
        const words = (
          <span className="max-lg:hidden">{only?.label ?? label}</span>
        );
        const top = "border border-foreground/10 bg-popover shadow-sm";
        if (!kinds && !children) {
          return (
            <span
              key={each}
              aria-current="page"
              className={cn(PART, top, "cursor-default px-1.5 lg:px-2.5")}
            >
              <span className="sr-only lg:hidden">{label}</span>
              {picture}
              {words}
            </span>
          );
        }
        return (
          <ViewMenu
            key={each}
            name={`${label}${only ? `, only ${only.label}` : ""}. Change what it shows.`}
            className={cn(
              PART,
              top,
              "pr-1 pl-1.5 lg:pr-1.5 lg:pl-2",
              only && "border-foreground ring-1 ring-foreground",
            )}
            trigger={
              <>
                {only ? (
                  <span className="grid h-5 place-items-center px-0.5 [&>svg]:size-4.5">
                    {only.icon}
                  </span>
                ) : (
                  picture
                )}
                {words}
                <ChevronDown
                  className="size-3.5 text-muted-foreground"
                  aria-hidden
                />
              </>
            }
          >
            {kinds && <ViewKinds {...kinds} />}
            {children}
            <DropdownMenuSeparator />
            <ViewLine
              picture={<LayoutDashboard />}
              label="Overview"
              href={routes.overview(spaceKey, tripId)}
            />
          </ViewMenu>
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
