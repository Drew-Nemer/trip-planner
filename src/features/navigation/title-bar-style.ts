/**
 * The strip at the top of a page, the same while the page is still loading.
 * On a phone it is a bar of its own. From tablet width up it is only the
 * right-hand end of the one bar the trip's frame draws (see `TripNav`), so
 * it lies on top of that bar and has no surface itself. On a page that is a
 * scene (`TripPage edge`) it floats, since there is no column to sit in.
 */
export const TITLE_BAR =
  "glass sticky top-[calc(0.625rem+var(--safe-top))] z-20 -mx-2.5 mb-5 flex min-h-14 items-center gap-1.5 rounded-[1.25rem] py-1 pr-2 pl-4 md:fixed md:top-[calc(0.75rem+var(--safe-top))] md:right-3 md:mx-0 md:mb-0 md:min-h-15 md:border-transparent md:bg-transparent md:py-0 md:pr-2.5 md:pl-0 md:shadow-none md:backdrop-filter-none group-data-edge/page:max-md:fixed group-data-edge/page:max-md:inset-x-2.5 group-data-edge/page:max-md:mx-0";

/** Longer than this, a name is written smaller on a phone. */
export const LONG_NAME = 14;
/** Up to so many letters, a name fits beside a view right in the middle. */
export const SHORT_NAME = 10;

/**
 * On a trip's own views the strip has three parts on a phone: the trip, the
 * view you are in, and what to do. A short name leaves the view in the very
 * middle; a longer one gets the room first.
 */
export const threeParts = (letters: number) =>
  letters > SHORT_NAME
    ? "max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto_max-content] max-md:gap-1"
    : "max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)] max-md:gap-1";
