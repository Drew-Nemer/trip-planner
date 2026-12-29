/**
 * Going along the way: where they are, what they go by and what time it is at
 * any moment between two places. Moments are counted in halts, as the strip of
 * time counts them: 1.5 is halfway from the second to the third.
 */
import type { SunTimes } from "@/features/sky/sun";
import { TRAVEL_MODES } from "@/features/travel/modes";
import type { TravelMode } from "@/lib/database.types";
import { alongLine, curve, type Measured, measure, readLine } from "./line";
import { onWorld, type Spot } from "./project";
import { type Halt, roadKeys, type Track, type Way } from "./track";

/** A stretch as it is drawn. */
export type Drawn = Measured & { mode: TravelMode };

export type Route = {
  halts: Halt[];
  /** Where they are at each halt, also at one without a place of its own. */
  at: (Spot | null)[];
  /** Between each halt and the next. */
  stretches: Drawn[][];
};

/** Without a known road it is a gentle curve, and a walk goes straight. */
function drawn(way: Way, shapes: Readonly<Record<string, string>>): Drawn {
  const ends = [onWorld(way.from), onWorld(way.to)];
  if (TRAVEL_MODES[way.mode].byRoad) {
    const [there, back] = roadKeys(way);
    const known = readLine(shapes[there] ?? shapes[back] ?? "").map(onWorld);
    const road = shapes[there] ? known : known.reverse();
    // The road ends at the curb: the last steps to the door are drawn too.
    if (road.length > 1) {
      return { ...measure([ends[0], ...road, ends[1]]), mode: way.mode };
    }
  }
  const spots =
    way.mode === "walk"
      ? ends
      : curve(way.from, way.to, way.mode === "plane" ? "air" : "sketch");
  return { ...measure(spots), mode: way.mode };
}

/**
 * The halt whose place they are at: at one without a place still the last one
 * that has one, and before the first of those already that one.
 */
export function placedAt(halts: Halt[], index: number): Halt | undefined {
  const hasPlace = ({ point }: Halt) => point !== null;
  return (
    halts.slice(0, index + 1).findLast(hasPlace) ??
    halts.slice(index + 1).find(hasPlace)
  );
}

export function routeOf(
  { halts, ways }: Track,
  shapes: Readonly<Record<string, string>>,
): Route {
  return {
    halts,
    at: halts.map((_, index) => {
      const point = placedAt(halts, index)?.point;
      return point ? onWorld(point) : null;
    }),
    stretches: ways.map((between) => between.map((way) => drawn(way, shapes))),
  };
}

/** Where they are, and on the way what they go by and which way they face. */
export type Whereabouts = Spot & {
  /** Null while they are at a place. */
  by: TravelMode | null;
  /** Facing west. */
  isWest: boolean;
  /** Which stretch it is, and how far along it, for fading what is past. */
  stretch: number;
  part: number;
};

export function whereAt(route: Route, moment: number): Whereabouts | null {
  const { at, stretches } = route;
  const last = at.length - 1;
  const now = Math.min(last, Math.max(0, moment));
  const index = Math.floor(now);
  const place = at[index];
  if (!place) return null;
  const between = stretches[index] ?? [];
  const whole = between.reduce((sum, { length }) => sum + length, 0);
  const part = now - index;
  const still = { by: null, isWest: false, stretch: 0, part };
  if (part === 0 || whole === 0) return { ...place, ...still };
  let left = part * whole;
  for (const [stretch, line] of between.entries()) {
    if (left <= line.length || stretch === between.length - 1) {
      const far = line.length === 0 ? 0 : Math.min(1, left / line.length);
      const { x, y, index: near } = alongLine(line, far);
      const ahead = line.spots[Math.min(line.spots.length - 1, near + 1)];
      return {
        x,
        y,
        by: line.mode,
        isWest: ahead.x < line.spots[near].x,
        stretch,
        part: far,
      };
    }
    left -= line.length;
  }
  return { ...place, ...still };
}

const DAY = 24 * 60;

/** When they leave a halt for the next, if anything is known of it. */
function leaves(halts: Halt[], index: number): number | null {
  const [here, next] = [halts[index], halts[index + 1]];
  const over = here.to ?? here.from;
  if (!next || next.day !== here.day) return over;
  if (next.leave !== null) return Math.max(next.leave, here.from ?? 0);
  return over;
}

/**
 * The time of day at a moment, in minutes, or null where no plan around it
 * has a time. At a place it runs from its beginning to when they leave, as
 * far as `stayed` says. Between two it runs on to the start of the next.
 */
export function clockAt(
  { halts }: Route,
  moment: number,
  stayed = 0,
): number | null {
  const now = Math.min(halts.length - 1, Math.max(0, moment));
  const index = Math.floor(now);
  const part = now - index;
  const here = halts[index];
  if (!here) return null;
  const leaving = leaves(halts, index);
  const next = halts[index + 1];
  // Waking up somewhere has no time, setting off from there has.
  if (part === 0) return between(here.from ?? leaving, leaving, stayed);
  // The night between two days is not on this clock.
  if (next.day !== here.day) return leaving;
  return between(leaving, next.from, part);
}

function between(from: number | null, to: number | null, part: number) {
  if (from === null || to === null) return from ?? to;
  return Math.round(from + Math.max(0, to - from) * part);
}

/** "2:40 PM". */
export function clockWords(minutes: number): string {
  const at = ((minutes % DAY) + DAY) % DAY;
  const hour = Math.floor(at / 60);
  const rest = String(at % 60).padStart(2, "0");
  return `${hour % 12 || 12}:${rest} ${hour < 12 ? "AM" : "PM"}`;
}

/** Dusk and dawn take about this long, on either side of the sun's time. */
const DUSK = 40;

/** How dark it is, from 0 by day to 1 at night. */
export function darkness(minutes: number | null, sun: SunTimes): number {
  if (minutes === null) return 0;
  const at = minutes % DAY;
  const light = Math.min(at - (sun.rise - DUSK), sun.set + DUSK - at);
  return 1 - Math.min(1, Math.max(0, light / (2 * DUSK)));
}

/**
 * How dark it is at a moment of the trip. From one day to the next it gets
 * dark and light again, whatever the hours say.
 */
export function darkAt(
  route: Route,
  moment: number,
  stayed: number,
  sunOn: (day: string) => SunTimes,
): number {
  const index = Math.floor(moment);
  const [here, next] = [route.halts[index], route.halts[index + 1]];
  if (!here) return 0;
  const part = moment - index;
  const clock = clockAt(route, moment, stayed);
  const now = darkness(clock, sunOn(here.day));
  if (part === 0 || !next || next.day === here.day) return now;
  const morning = darkness(clockAt(route, index + 1), sunOn(next.day));
  const night = Math.sin(Math.PI * part);
  return Math.max(night, now + (morning - now) * part);
}

/** How long someone stays at a place while the day plays, in milliseconds. */
const STAY = 1100;
const GOING = { least: 1100, most: 2600 };

/**
 * How long playing takes at a place, and then on the way to the next: longer
 * for a longer one. `far` is counted in widths of the screen.
 */
export const paceOf = (far: number) => ({
  stay: STAY,
  go:
    far === 0 ? 350 : Math.min(GOING.most, GOING.least + Math.sqrt(far) * 1400),
});

/**
 * Where the clock is among the halts, for the line on the strip of time.
 * Null on a day that is not one of them, and before its first plan.
 */
export function momentNow(
  halts: Halt[],
  now: { today: string; minutes: number },
): number | null {
  const timed = halts.flatMap((halt, index) =>
    halt.day === now.today && halt.from !== null
      ? [{ at: halt.from, index }]
      : [],
  );
  const last = timed.findLast(({ at }) => at <= now.minutes);
  if (!last) return null;
  const next = timed.find(({ at }) => at > now.minutes);
  if (!next) return last.index;
  const part = (now.minutes - last.at) / (next.at - last.at);
  return last.index + (next.index - last.index) * part;
}
