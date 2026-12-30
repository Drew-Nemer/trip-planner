import { wordWidth } from "@/features/schedule/fitting";
import type { Shelf, Stand } from "./shelves";

/**
 * How the shelves fill a screen. The style sheet does the measuring; this
 * only says how many shelves go beside each other, so that the figures come
 * out as large as they can.
 */

/** More looks than this on one shelf slide sideways. */
const MOST = 6;
/** What a shelf needs beside and below its figures, in pixels. */
const SIDE = 150;
const FOOT = 66;
/** Below this height a page of shelves scrolls instead. */
const LEAST = 260;
/** The room under the strip on a usual computer. */
const SCREEN = 780;

/** Words beside a look take this much of the shelf as well. */
const TOLD = 120;

/** How many of so many shelves go side by side on a screen this wide. */
export function shelvesAcross(shelves: number, fit: Fit, width: number) {
  const tall = (across: number) => {
    const height = Math.max(LEAST, SCREEN / Math.ceil(shelves / across));
    const words = fit.told ? fit.looks * TOLD : 0;
    const room = width / across - SIDE - words;
    return Math.min(height - FOOT, (room * 2 * PLACE) / fit.wide, 460);
  };
  let best = 1;
  for (let across = 2; across <= shelves; across++) {
    if (tall(across) >= tall(best)) best = across;
  }
  return best;
}

/** A name this short is never broken, so it always fits a lower edge. */
const ONE_LINE = 9;

/** So many usual letters are as wide as one em of the name, as it is written. */
const PER_EM = 1.83;
const SPACE = 0.25;

/** A line's room in usual letters: "Commonwealth" takes more than twelve. */
const room = (words: string[]) => {
  const ems = words.reduce(
    (sum, word) => sum + SPACE + wordWidth(word),
    -SPACE,
  );
  return Math.max(words.join(" ").length, Math.ceil(ems * PER_EM));
};

/**
 * The letters a name needs beside each other. A longer one is written on two
 * lines, broken where they come out most alike: "The nice dinner" needs eight.
 * No word is ever broken.
 */
export function letters(name: string): number {
  const words = name.trim().split(/\s+/);
  if (words.join(" ").length <= ONE_LINE) return room(words);
  const breaks = words.map((_, at) =>
    Math.max(room(words.slice(0, at)), room(words.slice(at))),
  );
  return Math.min(...breaks);
}

/** The width a look gets, of its height, and with words beside it. */
const PLACE = 0.58;
const PLACE_TOLD = 0.45;
/** Each further choice stands this much to the side of the one before. */
const STEP = 0.145;

/** The width its looks take on a shelf, side by side, for the style sheet. */
export function needs(stands: Stand[]): string {
  const widths = stands.map(({ name, outfit }) => {
    const more = (outfit?.looks.length ?? 1) - 1;
    const place =
      more > 0
        ? `var(--figure) * ${PLACE + more * STEP} + 18px`
        : "var(--figure) * var(--place)";
    return `max(${place}, ${letters(name)} * var(--letter) + var(--around))`;
  });
  return `calc(${widths.join(" + var(--between) + ")})`;
}

export type Fit = {
  /** The most looks on any one shelf. */
  looks: number;
  /** The width those take together, counted in heights of a figure. */
  wide: number;
  /** Some name takes two lines, so the shelves have a higher edge. */
  isLong: boolean;
  /** There are words beside each look. */
  told: boolean;
};

export function fitOf(
  shelves: Pick<Shelf, "stands">[],
  { told = false } = {},
): Fit {
  const place = told ? PLACE_TOLD : PLACE;
  const wideOf = ({ outfit }: Stand) => {
    const choices = outfit?.looks.length ?? 1;
    return choices > 1 ? PLACE + (choices - 1) * STEP : place;
  };
  const widths = shelves.map(({ stands }) =>
    stands
      .map(wideOf)
      .sort((a, b) => b - a)
      .slice(0, MOST),
  );
  return {
    looks: Math.max(1, ...widths.map(({ length }) => length)),
    wide: Math.max(
      place,
      ...widths.map((shelf) => shelf.reduce((sum, wide) => sum + wide, 0)),
    ),
    isLong: shelves.some(({ stands }) =>
      stands.some(({ name }) => name.length > ONE_LINE),
    ),
    told,
  };
}
