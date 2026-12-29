import "server-only";
import { townIn } from "@/features/day-list/town";
import { sceneryFor } from "@/features/pictures/scenery";
import { sunTimes } from "@/features/sky/sun";
import { layOutRoute, legOn } from "@/features/stops/route";
import { getSkyPlace } from "@/features/weather/forecast";
import { townFor } from "@/features/weather/town-for";
import type { Activity, Stop, Trip } from "@/lib/database.types";

/** Where the trip is on each of its days: its land, and when the sun is up. */
export async function daysOf(
  trip: Trip,
  days: string[],
  activities: Activity[],
  stops: Stop[],
) {
  const legs = layOutRoute(stops, days);
  // With no stops named, the first address that says its town will do.
  const somewhere =
    legs.length === 0 &&
    activities.map(({ location }) => townIn(location)).find(Boolean);
  const [sky, ...found] = await Promise.all([
    somewhere ? getSkyPlace(somewhere) : null,
    ...legs.map(({ stop }) => getSkyPlace(townFor(stop.place, activities))),
  ]);
  const whole = sceneryFor({
    places: [trip.name, ...stops.map(({ place }) => place)],
    plans: activities,
  });
  const lands = legs.map(({ stop, from, to }) => {
    const plans = activities.filter(({ day }) => from <= day && day <= to);
    const own = sceneryFor({ places: [stop.place], plans });
    // A stop that says nothing about its land is like the rest of the trip.
    return own[0] === "countryside" ? whole : own;
  });
  return (day: string | null) => {
    const leg = day && legOn(legs, day);
    if (!leg) return { scenes: whole, sun: sunTimes(sky, day ?? days[0]) };
    const at = legs.indexOf(leg);
    return { scenes: lands[at], sun: sunTimes(found[at], day) };
  };
}
