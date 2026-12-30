import { mapQuery } from "@/features/itinerary/maps";
import { saysItArrives } from "@/features/travel/arrival";
import { departsBy } from "@/features/travel/spare";
import type { Activity } from "@/lib/database.types";

/**
 * Where to go from the door. A drive goes straight to the next stay. A coach
 * has to be caught first, so without the place of its stop there is no way to
 * show: the way to the lodge would send them past it.
 */
export function placeToGo(
  ride: Activity | null,
  town: string | undefined,
  nextStay: string | null,
): string | null {
  if (!ride) return nextStay;
  // "Coach arrives in Dorset" is in Dorset, which is not where it leaves from.
  if (departsBy(ride)) return saysItArrives(ride) ? null : mapQuery(ride, town);
  return mapQuery(ride, town) ?? nextStay;
}
