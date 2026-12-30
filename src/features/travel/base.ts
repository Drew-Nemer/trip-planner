/**
 * Where the travellers are based: the stay they sleep in, or home before the
 * first one and after the last. Nobody adds a plan for it. A day starts
 * where they woke up and ends where they go to bed.
 */
import { buildItinerary, stayPhrase } from "@/features/itinerary/days";
import { endAlone } from "@/features/itinerary/loose-time";
import { mapQuery } from "@/features/itinerary/maps";
import { layOutRoute, legOn } from "@/features/stops/route";
import type { Activity, Space, Stop, Trip } from "@/lib/database.types";
import type { Point } from "./distance";

/** What is known of the household's home. */
export type Home = Pick<Space, "home"> & {
  /** Where it is on the map, once found. */
  point: Point | null;
};

/** When most places let people in, and want them out, if nothing was said. */
export const USUAL_CHECK_IN = 15 * 60;
export const USUAL_CHECK_OUT = 11 * 60;

/** A time of day in minutes. */
const minutesOf = (clock: string) =>
  Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

type Stay = Activity & { end_day: string };

/** The stays that count: neither a maybe, nor skipped, nor an idea. */
export function staysIn(plans: Activity[]): Stay[] {
  return plans
    .filter(
      (plan): plan is Stay =>
        plan.category === "lodging" &&
        plan.end_day !== null &&
        plan.status !== "idea" &&
        plan.status !== "skipped" &&
        !plan.on_shelf,
    )
    .sort((a, b) => a.day.localeCompare(b.day));
}

/** Where they woke up on a day, if that was a stay of this trip. */
export const wokeUpIn = (stays: Stay[], day: string): Stay | undefined =>
  stays.findLast((stay) => stay.day < day && day <= stay.end_day);

/** Where they sleep on the night of a day. */
export const sleepsIn = (stays: Stay[], day: string): Stay | undefined =>
  stays.findLast((stay) => stay.day <= day && day < stay.end_day);

/** When a plan is over, in minutes of its day, or null when nobody knows. */
export function overAt(
  plan: Pick<Activity, "start_time" | "end_time" | "place_at">,
): number | null {
  const { start_time: start, end_time: end, place_at } = plan;
  if (!start) return endAlone(plan) ?? place_at;
  // Past midnight is still the same evening.
  if (end && end < start) return 24 * 60 - 1;
  return minutesOf(end ?? start);
}

/**
 * The stay they go back to at a time of a day. On a day they change places
 * it is the old one until they can check in, and the new one from then on.
 * Without a time it is where they sleep that night.
 */
export function stayAt(
  stays: Stay[],
  day: string,
  at: number | null,
): Stay | undefined {
  const old = wokeUpIn(stays, day);
  const tonight = sleepsIn(stays, day);
  if (!old || !tonight || old.id === tonight.id) return tonight ?? old;
  const checkIn =
    (tonight.start_time && minutesOf(tonight.start_time)) || USUAL_CHECK_IN;
  return at !== null && at < checkIn ? old : tonight;
}

/** The address of a stay, or else its own name. */
function addressOf(stay: Activity): string | null {
  const name = stayPhrase(stay.title);
  // "where you’re staying" is what an unnamed one is called.
  return stay.location ?? (stay.title.includes(name) ? name : null);
}

/**
 * Gives every plan that happens where they are staying, or at home, the
 * address and the point of that place. The plan itself keeps neither, so
 * correcting the hotel's address corrects all of them.
 */
export function fillPlaces(plans: Activity[], home: Home | null): Activity[] {
  if (!plans.some((plan) => plan.goes_to)) return plans;
  const stays = staysIn(plans);
  return plans.map((plan) => {
    if (!plan.goes_to) return plan;
    if (plan.goes_to === "home") {
      return {
        ...plan,
        location: home?.home ?? null,
        lat: home?.point?.lat ?? null,
        lon: home?.point?.lon ?? null,
      };
    }
    const stay = stayAt(stays, plan.day, overAt(plan));
    return {
      ...plan,
      location: stay ? addressOf(stay) : null,
      lat: stay?.lat ?? null,
      lon: stay?.lon ?? null,
    };
  });
}

/** The trip that the days are read from. */
export type Ground = {
  plans: Activity[];
  /** Every day of the trip, in order. */
  days: string[];
  home: Home | null;
  /** The town they are in on a day, to find an address that names none. */
  townOn: (day: string) => string | undefined;
  /** Whether two plans are for different people. Left out, none are. */
  apart?: (one: Activity, other: Activity) => boolean;
};

export function groundOf(
  trip: Pick<Trip, "start_date" | "end_date">,
  stops: Stop[],
  plans: Activity[],
  home: Home | null,
): Ground {
  const days = buildItinerary(trip, plans).map(({ day }) => day);
  const legs = layOutRoute(stops, days);
  return {
    plans,
    days,
    home,
    townOn: (day) => legOn(legs, day)?.stop.place,
  };
}

/** A place a day starts from or ends at. */
export type Base = {
  kind: "stay" | "home";
  /** The stay's plan, for opening it. Null for home. */
  planId: string | null;
  /** To say in a sentence: "Pine Lodge", "where you’re staying", "home". */
  name: string;
  /** What to search the map for, if anything is known. */
  findOnMap: string | null;
  point: Point | null;
};

const asBase = (stay: Stay, { townOn }: Ground): Base => ({
  kind: "stay",
  planId: stay.id,
  name: stayPhrase(stay.title),
  findOnMap: mapQuery({ ...stay, location: addressOf(stay) }, townOn(stay.day)),
  point:
    stay.lat === null || stay.lon === null
      ? null
      : { lat: stay.lat, lon: stay.lon },
});

const atHome = ({ home }: Ground): Base | null =>
  home?.home
    ? {
        kind: "home",
        planId: null,
        name: "home",
        findOnMap: home.home,
        point: home.point,
      }
    : null;

/**
 * Where a day starts and where it ends. The trip's first day starts at home
 * and its last one ends there. A night with no stay on it, such as one on a
 * train, is left open rather than guessed.
 */
export function basesOn(
  ground: Ground,
  day: string,
): { start: Base | null; end: Base | null } {
  const { days } = ground;
  const stays = staysIn(ground.plans);
  const woke = wokeUpIn(stays, day);
  const tonight = sleepsIn(stays, day);
  return {
    start: woke
      ? asBase(woke, ground)
      : day === days[0]
        ? atHome(ground)
        : null,
    end: tonight
      ? asBase(tonight, ground)
      : day === days.at(-1)
        ? atHome(ground)
        : null,
  };
}

/**
 * Where "back" is after a plan: the stay they have then, or home once they
 * have checked out for the last time. Null when nobody knows where home is:
 * the stay is behind them.
 */
export function backFrom(ground: Ground, plan: Activity): Base | null {
  const stays = staysIn(ground.plans);
  const at = overAt(plan);
  const stay = stayAt(stays, plan.day, at);
  const isLastDay = plan.day === ground.days.at(-1);
  if (!stay) return isLastDay ? atHome(ground) : null;
  const checkOut = stay.end_time ? minutesOf(stay.end_time) : USUAL_CHECK_OUT;
  const left = stay.end_day === plan.day && (at === null || at >= checkOut);
  return left && isLastDay ? atHome(ground) : asBase(stay, ground);
}
