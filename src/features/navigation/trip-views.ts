import { addDays, daysBetween, isDay } from "@/lib/dates";
import { routes } from "@/lib/routes";

/**
 * The three ways of looking at a trip: walking its path, its days as a
 * calendar, or its places on a map. They are one area. Each can be closer by
 * or further away, and shows the same days when you switch.
 */
export const LOOKS = {
  path: { label: "Path" },
  calendar: { label: "Calendar" },
  map: { label: "Map" },
} as const;

export type Look = keyof typeof LOOKS;

/**
 * What the switch in the title strip offers: the whole trip in a few lines,
 * the looks, and the bookings.
 */
export const VIEWS = {
  summary: { label: "Summary" },
  ...LOOKS,
  bookings: { label: "Bookings" },
} as const;

export type View = keyof typeof VIEWS;

/** A view that is a page of its own, without days or a zoom. */
export type PageView = Exclude<View, Look>;

export const PAGE_VIEWS: Record<
  PageView,
  (spaceKey: string, tripId: string) => string
> = { summary: routes.summary, bookings: routes.bookings };

export const isPageView = (view: View): view is PageView =>
  Object.hasOwn(PAGE_VIEWS, view);

/** How many days there are across the screen. */
export type Days = number | "all";

/**
 * How close each look can come, nearest first. A page that learns to draw
 * another number of days adds it here, and the zoom buttons, the switch and
 * what a trip opens on all follow.
 */
export const LEVELS: Record<Look, Days[]> = {
  path: [1, "all"],
  calendar: [1, 3, 5, "all"],
  map: [1, "all"],
};

/** What someone is looking at. It is also what the address says. */
export type TripPlace = {
  look: Look;
  days: Days;
  /** The day being looked at. */
  day?: string;
  /** The one kind of plan showing, as the day list spells it. */
  show?: string;
  /** Left out, outfits are laid over the plans. */
  outfits?: "off";
};

/**
 * What someone was last looking at anywhere in a trip. Trip, Outfits and
 * Packing share it, so each opens on the same day and the same person.
 */
export type Kept = Partial<TripPlace> & {
  /** The day was today when it was looked at, so nobody chose that date. */
  wasToday?: true;
  /** Whose clothes or bag it was: a person's id. */
  who?: string;
  /** The bag that was open, or "all" for all of them. */
  bag?: string;
  /** Trip was left on this page, not on one of the looks. */
  page?: PageView;
};

/** Just enough of a trip to know how far it stretches. */
export type TripSpan = { id: string; start_date: string; end_date: string };

/** A day from an address, or nothing when there is no such day. */
export function readDay(value: string | null | undefined): string | undefined {
  return value && isDay(value) ? value : undefined;
}

/** What links said before the looks counted their days. */
const OLD_VIEWS: Record<string, Days> = {
  day: 1,
  "3days": 3,
  week: 7,
  trip: "all",
};

/** Reads `days`, or the `view` of a link from before. */
export function readDays(
  value: string | null | undefined,
  oldView?: string | null,
): Days | undefined {
  if (value === "all") return "all";
  if (value && /^[1-9]\d?$/.test(value)) return Number(value);
  return oldView && Object.hasOwn(OLD_VIEWS, oldView)
    ? OLD_VIEWS[oldView]
    : undefined;
}

const PAGES: Record<Look, (spaceKey: string, tripId: string) => string> = {
  path: routes.board,
  calendar: routes.schedule,
  map: routes.map,
};

/**
 * The address that shows a trip in a certain way. The calendar at one day is
 * the day list, which has a page of its own.
 */
export function tripHref(
  spaceKey: string,
  tripId: string,
  { look, days, day, show, outfits }: TripPlace,
): string {
  const list = look === "calendar" && nearestLevel(look, days) === 1;
  const query = new URLSearchParams();
  if (!list) query.set("days", String(days));
  if (day) query.set("day", day);
  if (show) query.set("show", show);
  if (outfits) query.set("outfits", outfits);
  const page = list ? routes.trip : PAGES[look];
  const text = query.toString();
  return `${page(spaceKey, tripId)}${text && `?${text}`}`;
}

/**
 * Outfits, open on the same person's and at the shelf of the same day. A wide
 * screen puts what they wear that day on the stage.
 */
export function outfitsHref(
  spaceKey: string,
  tripId: string,
  { who, day }: Kept,
): string {
  const query = new URLSearchParams();
  if (who) query.set("who", who);
  if (day) query.set("at", day);
  const text = query.toString();
  return `${routes.outfits(spaceKey, tripId)}${text && `?${text}`}`;
}

/**
 * Packing, as it was left. After looking at someone's clothes it opens their
 * own bag instead: `for` lets the page find which one that is.
 */
export function packingHref(
  spaceKey: string,
  tripId: string,
  { who, bag }: Kept,
): string {
  const query = bag
    ? `?${new URLSearchParams({ bag })}`
    : who
      ? `?${new URLSearchParams({ for: who })}`
      : "";
  return `${routes.packing(spaceKey, tripId)}${query}`;
}

/** What is kept after a change. Another person's bag is another bag. */
export function keeping(before: Kept, change: Kept, today: string): Kept {
  const isSomeoneElse = change.who !== undefined && change.who !== before.who;
  return {
    ...before,
    ...(isSomeoneElse && { bag: undefined }),
    ...("day" in change && {
      wasToday: change.day === today ? true : undefined,
    }),
    ...change,
  };
}

/**
 * What is still true of what was kept. "Today" is over by the next morning,
 * and each page then opens on the new one. A day someone chose stays.
 */
export function stillKept(
  { day, wasToday, ...kept }: Kept,
  today: string,
): Kept {
  const isOver = wasToday && day !== today;
  return isOver ? kept : { ...kept, day, wasToday };
}

const size = (days: Days) => (days === "all" ? Infinity : days);

/**
 * How close the calendar can come on a phone, where three days fill the
 * screen: five would look the same as three, and so would a trip that short.
 */
export function phoneLevels(length: number): Days[] {
  return length > 5 ? [1, 3, "all"] : [1, "all"];
}

/** The closest level a look can draw that leaves none of the days out. */
export function nearestLevel(
  look: Look,
  days: Days,
  levels: Days[] = LEVELS[look],
): Days {
  return levels.find((level) => size(level) >= size(days)) ?? "all";
}

/**
 * One step closer or further away, or null when there is none. Levels that
 * would show more days than the trip has are passed over.
 */
export function zoomed(
  look: Look,
  days: Days,
  trip: TripSpan,
  way: "in" | "out",
  among: Days[] = LEVELS[look],
): Days | null {
  const length = daysBetween(trip.start_date, trip.end_date) + 1;
  const now = size(nearestLevel(look, days, among));
  const levels = among.filter(
    (level) => level === "all" || level === 1 || level < length,
  );
  const next =
    way === "in"
      ? levels.findLast((level) => size(level) < now)
      : levels.find((level) => size(level) > now);
  return next ?? null;
}

/**
 * What fits the moment: the whole trip before leaving, today during it, and
 * its last day once it is over. It keeps the look picked last, unless that one
 * cannot come so close yet.
 */
export function homePlace(
  trip: TripSpan,
  today: string | null,
  look: Look,
): TripPlace {
  if (today === null || today < trip.start_date) return { look, days: "all" };
  const day = today > trip.end_date ? trip.end_date : today;
  return {
    look: LEVELS[look].includes(1) ? look : "calendar",
    days: 1,
    day,
  };
}

/** The first day on screen, so that no row of days runs off the trip's end. */
export function firstShown(
  day: string,
  days: Days,
  first: string,
  last: string,
): string {
  if (days === "all" || day <= first) return first;
  const latest = addDays(last, 1 - days);
  return latest <= first ? first : day > latest ? latest : day;
}

/** Whether an address is one of the looks at a trip. */
export function isTripView(
  pathname: string,
  spaceKey: string,
  tripId: string,
): boolean {
  return [
    routes.trip,
    ...Object.values(PAGES),
    ...Object.values(PAGE_VIEWS),
  ].some((page) => page(spaceKey, tripId) === pathname);
}
