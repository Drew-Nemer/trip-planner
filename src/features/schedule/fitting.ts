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
const LEAST = 11;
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

/** How many lines a name takes. A word that is wider than a line is broken. */
export function linesOf(name: string, { width, size, lead = 0 }: Line): number {
  let lines = 1;
  let used = lead;
  for (const word of name.split(/\s+/)) {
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

export type FittedName = {
  size: number;
  /** How many lines it may take: past those it ends in dots. */
  lines: number;
  /** One word is wider than the plan, and goes on on the next line. */
  isBroken: boolean;
  /** All of it can be read, with no word broken. */
  isWhole: boolean;
  /** How high its lines are together. */
  height: number;
};

/** Writes a name whole, in smaller letters if it takes that. */
export function fitName(
  name: string,
  { height, ...line }: Line & { height: number },
): FittedName {
  const longest = Math.max(...name.split(/\s+/).map(wordWidth));
  const at = (size: number): FittedName => {
    // Letters leave some of their line free, so the last one may stand out.
    const most = Math.floor((height + 1) / (size * LINE));
    const room = Math.min(Math.max(most, 1), MOST_LINES);
    const takes = linesOf(name, { ...line, size });
    const isBroken = longest * size > line.width;
    return {
      size,
      // The widths are close, not exact: where there is room, one more.
      lines: Math.min(takes + 1, room),
      isBroken,
      isWhole: !isBroken && takes <= room,
      height: Math.min(takes, room) * size * LINE,
    };
  };
  for (let size = line.size; size >= LEAST; size -= 0.5) {
    const fitted = at(size);
    if (fitted.isWhole) return fitted;
  }
  // Dots at the end say that there is more; large letters are read faster.
  const large = at(line.size);
  return large.isBroken ? at(LEAST) : large;
}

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

export type FittedPlan = {
  name: FittedName;
  /** Its picture: above the name, beside it, or left out. */
  mark: "above" | "beside" | null;
  /** The time it starts, or its part of the day, under the name. */
  isTimed: boolean;
  /** Whoever wears a look for it stands in it. */
  hasFigure: boolean;
  /** What stays free at the right, for them or for a head from below. */
  room: number;
};

/** What is free above and under the words, where a picture is above them. */
const EDGES = 8;
/** What a plan needs over its words before the time is written too. */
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

/** How large the word under a name is written, at most. */
const PART = 13;

/** A name with its picture above it, beside it, or without one. */
function fitWords(
  name: string,
  { width, height, lead, sizes }: Omit<PlanRoom, "figures" | "isShaded"> & Lead,
): Pick<FittedPlan, "name" | "mark"> {
  const line = { width, height, size: sizes.name, lead };
  const under = height - EDGES - sizes.mark;
  if (under >= sizes.name * LINE) {
    const above = fitName(name, { ...line, height: under });
    if (above.isWhole || above.lines >= 3)
      return { mark: "above", name: above };
  }
  const beside = fitName(name, { ...line, width: width - sizes.beside });
  if (beside.isWhole && beside.size === sizes.name) {
    return { mark: "beside", name: beside };
  }
  // The picture gives up its place before a word does.
  const alone = fitName(name, line);
  return alone.isWhole || beside.isBroken
    ? { mark: null, name: alone }
    : { mark: "beside", name: beside };
}

/**
 * What fits in a plan. Its name comes first. Where it stands says when it is,
 * but not that this is only "Afternoon": so that word comes before its picture.
 */
export function fitPlan(
  name: string,
  {
    width,
    figures,
    isShaded,
    part = null,
    ...rest
  }: PlanRoom & Lead & { part?: string | null },
): FittedPlan {
  const { height, sizes } = rest;
  const reach = ({ name, mark }: Pick<FittedPlan, "name" | "mark">) =>
    (mark === "above" ? sizes.mark : 0) + EDGES + name.height;
  const free = fitWords(name, { ...rest, width });
  const isClear =
    (figures === 0 && !isShaded) ||
    // In a tall plan the words end above every head.
    height >= reach(free) + sizes.time + sizes.figure;
  const room = isClear
    ? 0
    : sizes.room + (Math.max(figures, 1) - 1) * NEXT_PERSON;
  const words = isClear
    ? free
    : fitWords(name, { ...rest, width: width - room });
  const fitted = { room, hasFigure: figures > 0 };
  if (part && words.mark !== "above") {
    const line = { height: height - sizes.time, size: sizes.name };
    for (const mark of ["beside", null] as const) {
      const across = width - room - (mark ? sizes.beside : 0);
      const over = fitName(name, { ...line, width: across, lead: rest.lead });
      if (
        over.isWhole &&
        over.height <= line.height &&
        wordWidth(part) * PART <= across
      ) {
        return { ...fitted, name: over, mark, isTimed: true };
      }
    }
  }
  return {
    ...words,
    ...fitted,
    isTimed:
      words.mark === "above" && height >= reach(words) + sizes.time + AIR,
  };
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
    sizes,
  }: PlanRoom & {
    /** No look is picked for it: its outline stands there where it can. */
    isMissing?: boolean;
  },
): FittedPlan {
  const line = { width, height, size: sizes.halfName };
  const alone = fitName(name, line);
  const left = height - EDGES - alone.height;
  const plan = { name: alone, mark: null, isTimed: false, room: 0 };
  // Whoever stands there says who goes, and so does a face in their place.
  if (figures > 0 && left >= sizes.halfFigure) {
    const most = Math.floor(
      (height - EDGES - sizes.halfFigure) / (alone.size * LINE),
    );
    const lines = Math.min(alone.lines, Math.max(most, 1));
    return { ...plan, name: { ...alone, lines }, hasFigure: true };
  }
  const isUnderHead = isShaded && left < sizes.halfFigure / 2;
  if (isMissing || isUnderHead) {
    const beside = fitName(name, { ...line, width: width - sizes.halfRoom });
    // Nobody reads "Skiin g". The outline goes before a word is broken.
    const hasFigure = isMissing && !beside.isBroken;
    if (hasFigure || isUnderHead) {
      return { ...plan, name: beside, hasFigure, room: sizes.halfRoom };
    }
  }
  return {
    ...plan,
    mark: left >= sizes.mark ? "above" : null,
    hasFigure: false,
  };
}
