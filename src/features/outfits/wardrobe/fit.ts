import type { Shelf } from "./shelves";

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

/** How many of so many shelves go side by side on a screen this wide. */
export function shelvesAcross(
  shelves: number,
  looks: number,
  width: number,
): number {
  const tall = (across: number) => {
    const height = Math.max(LEAST, SCREEN / Math.ceil(shelves / across));
    const room = (width / across - SIDE) / looks;
    return Math.min(height - FOOT, room * 2, 460);
  };
  let best = 1;
  for (let across = 2; across <= shelves; across++) {
    if (tall(across) >= tall(best)) best = across;
  }
  return best;
}

/** A name this short is never broken, so it always fits a lower edge. */
const ONE_LINE = 9;

/**
 * The letters a name needs beside each other. A longer one is written on two
 * lines, broken where they come out most alike: "The nice dinner" needs eight.
 */
export function letters(name: string): number {
  const all = name.trim();
  if (all.length <= ONE_LINE) return all.length;
  const words = all.split(/\s+/);
  const breaks = words.map((_, at) =>
    Math.max(
      words.slice(0, at).join(" ").length,
      words.slice(at).join(" ").length,
    ),
  );
  return Math.min(...breaks);
}

export type Fit = {
  /** The most looks on any one shelf. */
  looks: number;
  /** Some name takes two lines, so the shelves have a higher edge. */
  isLong: boolean;
};

export function fitOf(shelves: Pick<Shelf, "stands">[]): Fit {
  const most = Math.max(1, ...shelves.map(({ stands }) => stands.length));
  return {
    looks: Math.min(most, MOST),
    isLong: shelves.some(({ stands }) =>
      stands.some(({ name }) => name.length > ONE_LINE),
    ),
  };
}
