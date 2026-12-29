/**
 * How they come out of one door and up to the next. They stand beside a
 * building, and set out behind it: nobody walks across its windows.
 */
import { type Route, whereAt } from "./journey";
import { type Spot, worldAt } from "./project";

/** A building on the map: its foot, and how large its picture is in pixels. */
export type Building = { spot: Spot; wide: number; tall: number };

/** How finely a way is looked over. */
const STEPS = 48;
/** Half as wide as they are tall is what they take up, with some air. */
const HALF = 0.16;

/** Whether somebody with their feet there stands in front of it, or behind. */
function isClear(feet: Spot, building: Building, man: number, world: number) {
  const across = Math.abs(feet.x - building.spot.x) * world;
  const down = (feet.y - building.spot.y) * world;
  return (
    across >= building.wide / 2 + man * HALF ||
    down <= -building.tall ||
    down >= man
  );
}

/**
 * The part of the way from a halt to the next, from 0 to 1, on which they are
 * past the first building and not yet at the second. Null where the two are so
 * near that there is no such part.
 */
export function openRoad(
  route: Route,
  index: number,
  [from, to]: [Building, Building],
  man: number,
  zoom: number,
): { from: number; to: number } | null {
  const world = worldAt(zoom);
  const parts = Array.from({ length: STEPS - 1 }, (_, at) => (at + 1) / STEPS);
  const isPast = (part: number, building: Building) => {
    const at = whereAt(route, index + part);
    return at !== null && isClear(at, building, man, world);
  };
  const off = parts.find((part) => isPast(part, from));
  const up = parts.findLast((part) => isPast(part, to));
  return off !== undefined && up !== undefined && off < up
    ? { from: off, to: up }
    : null;
}
