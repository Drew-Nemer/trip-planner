/** How far apart two places are, and the words for it. */
import type { TravelMode } from "@/lib/database.types";
import { DETOUR, kilometres, type Point, WALK_DETOUR } from "./distance";
import { TRAVEL_MODES } from "./modes";

export type Far = {
  miles: number;
  /** Worked out from the map and not from the road, so it is said as "about". */
  guess: boolean;
};

const MILE = 1609.344;
/** What is closer than this is around the corner, and a number adds nothing. */
const NEAR = 0.2;

/**
 * How far it is from one place to the other. Null for what goes by rail, air
 * or water: nobody knows its way, and the straight line would not be it.
 */
export function farBetween(
  from: Point,
  to: Point,
  mode: TravelMode,
  /** The length of the road, once it was looked up. */
  meters?: number,
): Far | null {
  const { byRoad } = TRAVEL_MODES[mode];
  if (byRoad && meters !== undefined) {
    return { miles: meters / MILE, guess: false };
  }
  if (!byRoad && mode !== "walk") return null;
  const detour = byRoad ? DETOUR : WALK_DETOUR;
  return {
    miles: (kilometres(from, to) * detour * 1000) / MILE,
    guess: true,
  };
}

/** What it is rounded to. A guess must not look as if it was measured. */
function stepOf({ miles, guess }: Far): number {
  if (miles < 0.95) return 0.1;
  if (!guess) return miles < 9.95 ? 0.1 : 1;
  if (miles < 9.5) return 1;
  return miles < 100 ? 5 : 10;
}

/** "1.3 miles", "about 20 miles", or null when there is nothing to say. */
export function farWords(far: Far | null | undefined): string | null {
  if (!far || far.miles < NEAR) return null;
  const step = stepOf(far);
  // Rounded once more, because 13 times 0.1 is not quite 1.3.
  const miles = Math.round(Math.round(far.miles / step) * step * 10) / 10;
  return `${far.guess ? "about " : ""}${miles} ${miles === 1 ? "mile" : "miles"}`;
}
