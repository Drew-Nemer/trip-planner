import { routes } from "@/lib/routes";

/**
 * Every way of looking at a trip, in the order its View button offers them.
 * They are one area: the same days and plans, drawn differently. A new view
 * is one line here and a picture in `ViewPicture`.
 */
export const TRIP_VIEWS = {
  list: { label: "List", href: routes.trip },
  calendar: { label: "Calendar", href: routes.schedule },
  board: { label: "Whole trip", href: routes.board },
  overview: { label: "Overview", href: routes.overview },
} as const;

export type TripView = keyof typeof TRIP_VIEWS;

export const TRIP_VIEW_VALUES = Object.keys(TRIP_VIEWS) as TripView[];

/** What Trip opens until a view has been used on this device. */
const FIRST: TripView = "overview";

/**
 * The address Trip opens. `last` is the view used last, as `KeepView` keeps
 * it: its name, and after a colon how many days the calendar showed.
 */
export function tripHref(
  spaceKey: string,
  tripId: string,
  last: string | null,
): string {
  const [name = "", span = ""] = (last ?? "").split(":");
  const view = Object.hasOwn(TRIP_VIEWS, name) ? (name as TripView) : FIRST;
  const href = TRIP_VIEWS[view].href(spaceKey, tripId);
  return view === "calendar" && /^\w+$/.test(span)
    ? `${href}?view=${span}`
    : href;
}

/** Whether an address is one of the views of a trip. */
export function isTripView(
  pathname: string,
  spaceKey: string,
  tripId: string,
): boolean {
  return TRIP_VIEW_VALUES.some(
    (view) => TRIP_VIEWS[view].href(spaceKey, tripId) === pathname,
  );
}
