import { cityKindFor } from "@/features/pictures/city-kinds";
import { type Scene, sceneryFor } from "@/features/pictures/scenery";
import type { Leg } from "@/features/stops/route";
import type { Activity } from "@/lib/database.types";

/**
 * What the place they sleep in looks like. A stop named after a city is that
 * city, whatever is planned there: a paddle on Lake Union does not take them
 * out of Seattle. For any other name the plans made there say what it is like.
 */
export function nightScene(
  leg: Leg | undefined,
  /** What the trip is called, for a trip with no stops. */
  names: string[],
  plans: Activity[],
): Scene {
  if (!leg) return sceneryFor({ places: names, plans })[0];
  const { place } = leg.stop;
  return (
    cityKindFor([place], []) ??
    sceneryFor({
      places: [place],
      plans: plans.filter(({ day }) => leg.from <= day && day <= leg.to),
    })[0]
  );
}
