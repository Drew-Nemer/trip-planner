"use client";

import { useKept } from "@/features/navigation/trip-place";
import { ViewButton } from "@/features/schedule/view-button";
import { carouselHref, shelvesHref } from "./hrefs";
import { viewChoices } from "./view-choices";

/**
 * The View button over the shelves. Every other view opens on the look or the
 * day she is at now, and only this side knows how far she has scrolled.
 */
export function ShelvesView({
  spaceKey,
  tripId,
  who,
  look,
  day,
  days,
  busy,
  came,
}: {
  spaceKey: string;
  tripId: string;
  who?: string;
  /** Where the stage opens, if there is a look to put on it. */
  look: string | null;
  /** The one day on show, or null for all of them. */
  day: string | null;
  days: string[];
  /** The first day with something on its shelf, for before she looked at any. */
  busy: string;
  /** The look or plan she came from, and its day. */
  came: { at: string; day: string | null } | null;
}) {
  const { day: seen } = useKept(tripId);
  const here = day ?? (seen && days.includes(seen) ? seen : null);
  const at = came && (!here || came.day === here) ? came.at : here;
  return (
    <ViewButton
      tour="outfits-view"
      current={day ? "day" : "all"}
      choices={viewChoices({
        look,
        carousel: carouselHref(spaceKey, tripId, { who, at }),
        all: shelvesHref(spaceKey, tripId, { who, at }),
        day: shelvesHref(spaceKey, tripId, { who, day: here ?? busy, at }),
      })}
    />
  );
}
