/**
 * The strip at the top of a page, the same while the page is still loading.
 * On a phone it is a bar of its own. From tablet width up it is only the
 * right-hand end of the one bar the trip's frame draws (see `TripNav`), so
 * it lies on top of that bar and has no surface itself. On a page that is a
 * scene (`TripFrame edge`) it floats, since there is no column to sit in.
 */
export const TITLE_BAR =
  "glass sticky top-[calc(0.625rem+var(--safe-top))] z-20 -mx-2.5 mb-5 flex min-h-14 items-center gap-1.5 rounded-[1.25rem] py-1 pr-2 pl-4 md:fixed md:top-[calc(0.75rem+var(--safe-top))] md:right-3 md:mx-0 md:mb-0 md:min-h-15 md:border-transparent md:bg-transparent md:py-0 md:pr-2.5 md:pl-0 md:shadow-none md:backdrop-filter-none group-data-edge/trip:max-md:fixed group-data-edge/trip:max-md:inset-x-2.5 group-data-edge/trip:max-md:mx-0";
