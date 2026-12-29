import "server-only";
import { townIn } from "@/features/day-list/town";
import { landOn, landsOf } from "@/features/pictures/lands";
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
  const lands = landsOf({ trip, stops, plans: activities });
  return (day: string | null) => {
    const land = landOn(lands, day);
    const leg = day && legOn(legs, day);
    if (!leg) return { land, sun: sunTimes(sky, day ?? days[0]) };
    return { land, sun: sunTimes(found[legs.indexOf(leg)], day) };
  };
}
