import { clock, clockWithHalf } from "./hours";

/** Bold text letters by how wide they are, in ems, measured in a browser. */
const WIDTHS: [letters: string, ems: number][] = [
  ["ijlI'", 0.28],
  ["r,’ft.:()J1-", 0.38],
  ["szvxLTZ7", 0.54],
  ["CDHNG&", 0.76],
  ["ABKUV", 0.7],
  ["mwMOQW", 0.92],
  [" \u00a0", 0.25],
  ["…", 0.78],
];
const OTHERS = 0.62;
const SPACE = 0.25;
/** Keeps "10 am" on one line. */
const HARD_SPACE = "\u00a0";
/** Where a line may end. */
const BREAKS = /[^\S\u00a0]+/;
/** What stays on one line: a word, or a part of it up to its hyphen. */
const PIECES = /[^\s-]+(?:\u00a0[^\s-]+)*-*|-+/g;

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
const LEAST = 11;
/** The smallest it is written to keep a long word whole. */
const TINY = 10;
/** The widths are close, not exact: a word needs this much of a line free. */
const SPARE = 1.025;
/** How high a line of a name is, for each pixel its letters are large. */
const LINE = 1.19;
/** No name needs more lines than this. */
const MOST_LINES = 5;

type Line = {
  /** In pixels, like everything here. */
  width: number;
  size: number;
  /** What stands before the first word on its line. */
  lead?: number;
};

/** How many lines a name takes. */
export function linesOf(name: string, { width, size, lead = 0 }: Line): number {
  let lines = 1;
  let used = lead;
  for (const word of name.split(BREAKS)) {
    const wide = wordWidth(word) * size;
    if (used > 0 && used + SPACE * size + wide > width) {
      lines += 1;
      used = 0;
    }
    used += (used > 0 ? SPACE * size : 0) + wide;
    while (used > width) {
      lines += 1;
      used -= width;
    }
  }
  return lines;
}

/** Whether a word stays on one line, with letters this large. */
const isOnLine = (
  word: string,
  { width, size }: Pick<Line, "width" | "size">,
) => wordWidth(word) * size * SPARE <= width;

/**
 * A name in which every word that is wider than a line ends in dots. Nobody
 * reads "Shoppin g", and the whole name is one tap away.
 */
export function cutWords(
  name: string,
  line: Pick<Line, "width" | "size">,
): string {
  return name.replace(PIECES, (piece) => {
    if (isOnLine(piece, line)) return piece;
    const letters = [...piece];
    while (letters.length > 1 && !isOnLine(`${letters.join("")}…`, line)) {
      letters.pop();
    }
    return `${letters.join("")}…`;
  });
}

export type FittedName = {
  size: number;
  /** How wide its lines are. */
  width: number;
  /** How many lines it may take: past those it ends in dots. */
  lines: number;
  /** One word is wider than the plan: see `cutWords`. */
  isCut: boolean;
  /** All of it can be read. */
  isWhole: boolean;
  /** How high its lines are together. */
  height: number;
};

/** Writes a name whole, in smaller letters if it takes that. */
export function fitName(
  name: string,
  { height, ...line }: Line & { height: number },
): FittedName {
  const { width } = line;
  const pieces = name.match(PIECES) ?? [name];
  const at = (size: number): FittedName => {
    // Letters leave some of their line free, so the last one may stand out.
    const most = Math.floor((height + 1) / (size * LINE));
    const room = Math.min(Math.max(most, 1), MOST_LINES);
    const isCut = !pieces.every((piece) => isOnLine(piece, { width, size }));
    const shown = isCut ? cutWords(name, { width, size }) : name;
    const takes = linesOf(shown, { ...line, size });
    return {
      size,
      width,
      // The widths are close, not exact: where there is room, one more.
      lines: Math.min(takes + 1, room),
      isCut,
      isWhole: !isCut && takes <= room,
      height: Math.min(takes, room) * size * LINE,
    };
  };
  for (let size = line.size; size >= LEAST; size -= 0.5) {
    const fitted = at(size);
    if (fitted.isWhole) return fitted;
  }
  // Dots at the end say that there is more; large letters are read faster.
  const large = at(line.size);
  if (!large.isCut) return large;
  for (let size = LEAST; size >= TINY; size -= 0.5) {
    const small = at(size);
    if (!small.isCut) return small;
  }
  return at(LEAST);
}

/** Whether a name had to give up more than room for its picture is worth. */
const isSqueezed = ({ isCut, size }: FittedName) => isCut || size < LEAST;

/** What a phone and a wide screen give a plan, as in the styles. */
export type PlanSizes = {
  /** How high the picture above a name is, with what is between them. */
  mark: number;
  /** How wide the picture beside a name is, with what is between them. */
  beside: number;
  name: number;
  time: number;
  /** How much of a plan's width one figure takes. */
  room: number;
  figure: number;
  /** The same for a plan that is half as wide as a day. */
  halfName: number;
  halfRoom: number;
  halfFigure: number;
};

/** When a plan is, as it is written on it. */
export type FittedTime = {
  words: string;
  /** On a line of its own above the name, instead of in front of it. */
  isAbove: boolean;
};

export type FittedPlan = {
  name: FittedName;
  /** Its picture: above the name, beside it, or left out. */
  mark: "above" | "beside" | null;
  /** The hour it starts, or its part of the day where there is room. */
  time: FittedTime | null;
  /** Whoever wears a look for it stands in it. */
  hasFigure: boolean;
  /** What stays free at the right, for them or for a head from below. */
  room: number;
};

/** What is free above and under the words, where a picture is above them. */
const EDGES = 8;
/** What a plan needs over its words before "Afternoon" is written too. */
const AIR = 7;
/** How much further to the left a second person stands. */
const NEXT_PERSON = 15;

type PlanRoom = {
  /** Between its edges. */
  width: number;
  height: number;
  /** How many people stand in it. */
  figures: number;
  /** The head of whoever stands on the plan below reaches into it. */
  isShaded: boolean;
  sizes: PlanSizes;
};

type Lead = Pick<Line, "lead">;

/** How large the word above a name is written, at most. */
const PART = 13;

/**
 * An hour as it can be written, the clearest first: "12:30 pm", or "12:30"
 * where that is too long. "2" alone would not say that it is a time.
 */
export function clockWays(minutes: number): string[] {
  const whole = clockWithHalf(minutes).replace(" ", HARD_SPACE);
  return minutes % 60 === 0 ? [whole] : [whole, clock(minutes)];
}

type Clocks = {
  /** The hour a plan starts, as it can be written. None if it has no hour. */
  clocks?: string[];
};

/** The clearest way to write an hour that fits on a line of its own. */
const onLine = (clocks: string[], width: number, size: number) =>
  clocks.find((words) => wordWidth(words) * size <= width) ?? clocks.at(-1);

const above = (words: string | undefined): FittedTime | null =>
  words === undefined ? null : { words, isAbove: true };

/** A name with its hour in front of it, whole if any way to write it is. */
function fitBehindClock(
  name: string,
  clocks: string[],
  line: Parameters<typeof fitName>[1],
): { name: FittedName; time: FittedTime } {
  const ways = clocks.map((words) => ({
    name: fitName(`${words} ${name}`, line),
    time: { words, isAbove: false },
  }));
  return ways.find(({ name }) => name.isWhole) ?? ways[ways.length - 1];
}

/** How large the words of a moment are, as in the styles. */
const MOMENT = 12;

/**
 * The hour in front of a moment's name, or null where they don't fit together:
 * a moment is one line, and stands at its hour.
 */
export function fitMoment(
  name: string,
  { width, clocks }: { width: number; clocks: string[] },
): string | null {
  const wide = (words: string) =>
    (wordWidth(words) + SPACE + wordWidth(name)) * MOMENT;
  return clocks.find((words) => wide(words) <= width) ?? null;
}

type FittedWords = Pick<FittedPlan, "name" | "mark" | "time">;

/** A name with its picture above it, beside it, or without one. */
function fitWords(
  name: string,
  {
    width,
    height,
    lead,
    sizes,
    clocks = [],
  }: Omit<PlanRoom, "figures" | "isShaded"> & Lead & Clocks,
): FittedWords {
  const line = { width, height, size: sizes.name, lead };
  const isTimed = clocks.length > 0;
  const under = height - EDGES - sizes.mark - (isTimed ? sizes.time : 0);
  if (under >= sizes.name * LINE) {
    const below = fitName(name, { ...line, height: under });
    if (below.isWhole || below.lines >= 3) {
      const time = above(onLine(clocks, width, sizes.name));
      return { mark: "above", name: below, time };
    }
  }
  const narrow = { ...line, width: width - sizes.beside };
  if (isTimed) {
    // The hour is on every plan that has one, so its picture gives way to it.
    const [clearest] = clocks;
    const beside = fitBehindClock(name, [clearest], narrow);
    return beside.name.isWhole && beside.name.size === sizes.name
      ? { mark: "beside", ...beside }
      : { mark: null, ...fitBehindClock(name, clocks, line) };
  }
  const beside = fitName(name, narrow);
  if (beside.isWhole && beside.size === sizes.name) {
    return { mark: "beside", name: beside, time: null };
  }
  // The picture gives up its place before a word does.
  const alone = fitName(name, line);
  return alone.isWhole || isSqueezed(beside)
    ? { mark: null, name: alone, time: null }
    : { mark: "beside", name: beside, time: null };
}

/**
 * What fits in a plan. The hour it starts is always there, in front of its
 * name or above it. A plan with no hour says "Afternoon" where there is room,
 * and that word comes before its picture.
 */
export function fitPlan(
  name: string,
  {
    width,
    figures,
    isShaded,
    part = null,
    ...rest
  }: PlanRoom & Lead & Clocks & { part?: string | null },
): FittedPlan {
  const { height, sizes } = rest;
  const reach = ({ name, mark, time }: FittedWords) =>
    EDGES +
    (mark === "above" ? sizes.mark : 0) +
    (time?.isAbove ? sizes.time : 0) +
    name.height;
  const free = fitWords(name, { ...rest, width });
  const isClear =
    (figures === 0 && !isShaded) ||
    // In a tall plan the words end above every head.
    height >= reach(free) + (part ? sizes.time : 0) + sizes.figure;
  const room = isClear
    ? 0
    : sizes.room + (Math.max(figures, 1) - 1) * NEXT_PERSON;
  const words = isClear
    ? free
    : fitWords(name, { ...rest, width: width - room });
  const fitted = { room, hasFigure: figures > 0 };
  if (!part) return { ...words, ...fitted };
  if (words.mark === "above") {
    const hasRoom = height >= reach(words) + sizes.time + AIR;
    return { ...words, ...fitted, time: hasRoom ? above(part) : null };
  }
  const line = { height: height - sizes.time, size: sizes.name };
  for (const mark of ["beside", null] as const) {
    const across = width - room - (mark ? sizes.beside : 0);
    const over = fitName(name, { ...line, width: across, lead: rest.lead });
    if (
      over.isWhole &&
      over.height <= line.height &&
      wordWidth(part) * PART <= across
    ) {
      return { ...fitted, name: over, mark, time: above(part) };
    }
  }
  return { ...words, ...fitted };
}

/** The words of one of two at the same time, with the hour on its own line. */
function fitHalfWords(
  name: string,
  clocks: string[],
  line: Parameters<typeof fitName>[1],
  time: number,
): Pick<FittedPlan, "name" | "time"> {
  if (clocks.length === 0) return { name: fitName(name, line), time: null };
  const height = line.height - time;
  const under = fitName(name, { ...line, height });
  return under.isWhole && under.height <= height
    ? { name: under, time: above(onLine(clocks, line.width, line.size)) }
    : fitBehindClock(name, clocks, line);
}

/** The same for one of two at the same time, half as wide as a day. */
export function fitHalf(
  name: string,
  {
    width,
    height,
    figures,
    isShaded,
    isMissing = false,
    clocks = [],
    sizes,
  }: PlanRoom &
    Clocks & {
      /** No look is picked for it: its outline stands there where it can. */
      isMissing?: boolean;
    },
): FittedPlan {
  const line = { width, height, size: sizes.halfName };
  const alone = fitHalfWords(name, clocks, line, sizes.time);
  const over = alone.time?.isAbove ? sizes.time : 0;
  const left = height - EDGES - over - alone.name.height;
  const plan = { ...alone, mark: null, room: 0 };
  // Whoever stands there says who goes, and so does a face in their place.
  if (figures > 0 && left >= sizes.halfFigure) {
    const most = Math.floor(
      (height - EDGES - over - sizes.halfFigure) / (alone.name.size * LINE),
    );
    const lines = Math.min(alone.name.lines, Math.max(most, 1));
    return { ...plan, name: { ...alone.name, lines }, hasFigure: true };
  }
  const isUnderHead = isShaded && left < sizes.halfFigure / 2;
  if (isMissing || isUnderHead) {
    const narrow = { ...line, width: width - sizes.halfRoom };
    const beside = fitHalfWords(name, clocks, narrow, sizes.time);
    // The outline goes before a word is cut or gets very small.
    const hasFigure = isMissing && !isSqueezed(beside.name);
    if (hasFigure || isUnderHead) {
      return { ...plan, ...beside, hasFigure, room: sizes.halfRoom };
    }
  }
  return {
    ...plan,
    mark: left >= sizes.mark ? "above" : null,
    hasFigure: false,
  };
}
