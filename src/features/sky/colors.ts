import type { SunTimes } from "./sun";

/**
 * The color of the sky through a day. Every color hangs on a time, not on a
 * place on the screen, so a list, a calendar and a board can each lay the
 * same sky out their own way. See design/plan/README.md for where the
 * colors come from.
 */

type Rgb = readonly [number, number, number];
type Stop = { at: number; color: Rgb };

const rgb = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];

export const NIGHT = "#24255c";
export const DAWN = "#f8d8c0";
const PLUM = rgb("#8f639a");
const INDIGO = rgb("#514a90");
const EVENING = rgb("#34336f");

const between = (low: number, value: number, high: number) =>
  Math.min(Math.max(value, low), high);

/** The day's colors in order, from the end of one night to the next. */
function stopsOf({ rise, set }: SunTimes): Stop[] {
  // The middle of the day goes by the clock, but never into dawn or dusk:
  // in a far northern winter the sun is not up until after nine.
  const inDay = (at: number) => between(rise + 20, at, set - 70);
  return [
    { at: rise - 150, color: rgb(NIGHT) },
    { at: rise - 120, color: EVENING },
    { at: rise - 95, color: INDIGO },
    { at: rise - 78, color: PLUM },
    { at: rise - 60, color: rgb(DAWN) },
    { at: rise, color: rgb("#f6e2d0") },
    { at: inDay(9 * 60 + 30), color: rgb("#d9e7ee") },
    { at: inDay(12 * 60), color: rgb("#bcd8e8") },
    { at: inDay(15 * 60), color: rgb("#c4dce8") },
    { at: set - 60, color: rgb("#e6dfd2") },
    { at: set - 30, color: rgb("#f6cfa8") },
    { at: set, color: rgb("#e8a090") },
    { at: set + 20, color: PLUM },
    { at: set + 45, color: INDIGO },
    { at: set + 90, color: EVENING },
    { at: set + 200, color: rgb(NIGHT) },
  ];
}

/** When the day's first light shows: the color a day opens on. */
export const firstLight = (sun: SunTimes) => sun.rise - 60;
/** When it is dark: from here on the night picture fits under the sky. */
export const nightfall = (sun: SunTimes) => sun.set + 90;

const css = (color: Rgb) =>
  `#${color.map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")}`;

function colorAt(stops: Stop[], at: number): Rgb {
  const next = stops.findIndex((stop) => stop.at >= at);
  if (next === 0) return stops[0].color;
  if (next === -1) return stops[stops.length - 1].color;
  const from = stops[next - 1];
  const to = stops[next];
  const part = to.at === from.at ? 1 : (at - from.at) / (to.at - from.at);
  return [0, 1, 2].map(
    (i) => from.color[i] + (to.color[i] - from.color[i]) * part,
  ) as unknown as Rgb;
}

/** The sky's color at a minute of the day, as a CSS color. */
export function skyAt(sun: SunTimes, at: number): string {
  return css(colorAt(stopsOf(sun), at));
}

/**
 * The sky from one time to another as a CSS background, first time at the
 * top. `place` says where a time belongs, from 0 at the top to 1 at the
 * bottom; left out, time runs evenly.
 */
export function skyBetween(
  sun: SunTimes,
  from: number,
  to: number,
  place: (at: number) => number = (at) => (at - from) / (to - from),
): string {
  const stops = stopsOf(sun);
  const start = css(colorAt(stops, from));
  if (to <= from) return start;
  const inside = stops
    .filter(({ at }) => at > from && at < to)
    .map(
      ({ at, color }) => `${css(color)} ${Math.round(place(at) * 1000) / 10}%`,
    );
  const colors = [`${start} 0%`, ...inside, `${css(colorAt(stops, to))} 100%`];
  return `linear-gradient(${colors.join(", ")})`;
}

const INK = rgb("#111114");
const WHITE = rgb("#ffffff");

function luminance(color: Rgb): number {
  const [r, g, b] = color.map((part) => {
    const value = part / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** What words straight on the sky are set in. */
export type SkyInk =
  | "ink"
  | "white"
  /** Neither reads well here: put the words on something frosted. */
  | "frost";

/** The least contrast small words need against what is behind them. */
const READABLE = 4.5;

/**
 * What to write in on a stretch of sky: ink by day, white by night. Right
 * after sunset there is a narrow band where neither is easy to read, and a
 * stretch that runs from day into night has no one answer either.
 */
export function inkOn(sun: SunTimes, from: number, to: number): SkyInk {
  const stops = stopsOf(sun);
  const colors = [
    colorAt(stops, from),
    ...stops.filter(({ at }) => at > from && at < to).map((stop) => stop.color),
    colorAt(stops, to),
  ];
  const worst = (ink: Rgb) =>
    Math.min(...colors.map((color) => contrast(ink, color)));
  if (worst(INK) >= READABLE) return "ink";
  return worst(WHITE) >= READABLE ? "white" : "frost";
}

/** The better of ink and white on the sky at one time. */
export const inkAt = (sun: SunTimes, at: number): "ink" | "white" => {
  const color = colorAt(stopsOf(sun), at);
  return contrast(INK, color) >= contrast(WHITE, color) ? "ink" : "white";
};

/** Whether a bar here has night behind it. */
export const isDark = (sun: SunTimes, at: number) =>
  contrast(WHITE, colorAt(stopsOf(sun), at)) >= READABLE;
