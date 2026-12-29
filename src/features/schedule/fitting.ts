/** Bold text letters by how wide they are, in ems, measured in a browser. */
const WIDTHS: [letters: string, ems: number][] = [
  ["ijlI'", 0.28],
  ["r,’ft.:()J1-", 0.38],
  ["szvxLTZ7", 0.54],
  ["CDHNG&", 0.76],
  ["ABKUV", 0.7],
  ["mwMOQW", 0.92],
];
const OTHERS = 0.62;
const SPACE = 0.25;

/** About how wide a word is in the bold text letters, in ems. */
export function wordWidth(word: string): number {
  return [...word].reduce(
    (width, letter) =>
      width +
      (WIDTHS.find(([letters]) => letters.includes(letter))?.[1] ?? OTHERS),
    0,
  );
}

/** The smallest a name is written, however narrow its column. */
const LEAST = 10.5;

export type Fitted = {
  withMark: boolean;
  size: number;
  /** Not even its first word fits, so it ends in dots on one line. */
  isCut: boolean;
  /** It fits on one line. */
  isShort: boolean;
};

/**
 * How to write a name on two lines so that no word is broken: with its
 * picture beside it if there is room, without if not, and only then in
 * smaller letters.
 */
export function fitName(
  name: string,
  {
    width,
    beside,
    size,
    lead = 0,
  }: {
    width: number;
    beside: number;
    size: number;
    /** What stands before the first word on its line, in pixels. */
    lead?: number;
  },
): Fitted {
  const words = name.split(/\s+/).map(wordWidth);
  const [word, second = 0] = words;
  const first = word + lead / size;
  const longest = Math.max(first, second);
  const whole = words.reduce(
    (sum, word) => sum + word + SPACE,
    lead / size - SPACE,
  );
  if (longest * size <= width - beside) {
    const isShort = whole * size <= width - beside;
    return { withMark: true, size, isCut: false, isShort };
  }
  const fits = Math.floor((width / longest) * 2) / 2;
  return {
    withMark: beside === 0,
    size: Math.max(LEAST, Math.min(size, fits)),
    isCut: first * LEAST > width + 2,
    isShort: false,
  };
}
