import { splitDay, type Timed } from "./timeline";

/** How much road one stop takes, and how tall the road's drawing is, in its own units. */
export const STOP_WIDTH = 92;
export const ROAD_HEIGHT = 82;
const HIGH = 35;
const LOW = 47;

/**
 * Where a stop sits on the road. The road rises and dips from one stop to
 * the next, so a day reads as a path and not as a ruler.
 */
export function stopPoint(index: number): { x: number; y: number } {
  return {
    x: STOP_WIDTH * index + STOP_WIDTH / 2,
    y: index % 2 === 0 ? HIGH : LOW,
  };
}

/**
 * The road through a day's stops as an SVG path. It starts one stop before
 * the first and ends one after the last, so it runs off both edges.
 */
export function roadPath(stops: number): string {
  const bend = STOP_WIDTH / 2;
  const start = stopPoint(-1);
  let path = `M${start.x} ${start.y}`;
  for (let index = 0; index <= Math.max(stops, 1); index++) {
    const { x, y } = stopPoint(index);
    path += ` S${x - bend} ${y} ${x} ${y}`;
  }
  return path;
}

export type StopTone = "past" | "now" | "next" | "later" | "maybe";

/**
 * How each stop of a day stands. `clock` is the minutes into the day when the
 * day is today, "over" for a day that has passed, and null for a day ahead.
 */
export function stopTones<T extends Timed & { id: string }>(
  plans: T[],
  clock: number | "over" | null,
): Map<string, StopTone> {
  const tones = new Map<string, StopTone>();
  for (const plan of plans) {
    const firm = clock === "over" ? "past" : "later";
    tones.set(plan.id, plan.status === "idea" ? "maybe" : firm);
  }
  if (typeof clock !== "number") return tones;
  const split = splitDay(plans, clock);
  for (const plan of split.earlier) tones.set(plan.id, "past");
  for (const plan of split.now) tones.set(plan.id, "now");
  if (split.next) tones.set(split.next.id, "next");
  return tones;
}
