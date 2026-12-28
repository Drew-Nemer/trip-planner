import { formatWeekday } from "@/lib/dates";

/**
 * The lie of the land: where the path runs, where each stop's card stands,
 * where she waits beside it, and where there is room for a tree. Everything
 * follows from the days and the width, so the same trip always gives the same
 * board, and any number of plans fits: the path just winds on.
 *
 * All positions are in pixels from the top left of the board.
 */

export type Point = { x: number; y: number };
/** A point on the path, and how far along the path it is. */
export type PathPoint = Point & { at: number };

export type Card = {
  id: string;
  /** The middle of the card. */
  x: number;
  y: number;
  /** Where she stands when this is her stop. */
  stand: PathPoint;
};

export type Day = {
  day: string;
  /** Where this day's hill begins. The first day has the landscape instead. */
  top: number;
  /** The top left corner of the day's name, clear of the path and of her. */
  heading: Point & { width: number };
  cards: Card[];
};

export type Tree = Point & {
  /** 1 is a tree in the foreground of the landscape. */
  scale: number;
  /** From 0 up to 1, to choose a kind of tree with. */
  pick: number;
};

export type Sizes = {
  cardWidth: number;
  /** Room for two lines of name. */
  cardHeight: number;
  /** The most cards in one row. */
  perRow: number;
  /** Free ground on both sides, so a wide screen keeps the path together. */
  side: number;
  /** Half the width of the path. */
  path: number;
  /** How tall she is. */
  figure: number;
  /** How wide one letter of a day's name is, about. */
  letter: number;
  /** From one row to the next. */
  rowGap: number;
  /** The same, with a day's name in between. */
  dayGap: number;
  /** How far the landscape is moved up, under the bars, to leave more ground. */
  lift: number;
  /** How far down the board the landscape's horizon then is. */
  horizon: number;
};

export type Board = {
  width: number;
  height: number;
  sizes: Sizes;
  days: Day[];
  path: PathPoint[];
  /** How long the path is. */
  length: number;
  trees: Tree[];
};

/** The screen width from which the wide landscape and the top bar are used. */
export const WIDE = 640;

export function sizesFor(width: number): Sizes {
  if (width < WIDE) {
    const cardWidth = Math.min(116, Math.floor((width - 104) / 3));
    return {
      cardWidth,
      cardHeight: Math.round(cardWidth * 0.7 + 58),
      perRow: 3,
      side: 0,
      path: 15,
      figure: 116,
      letter: 11,
      rowGap: 30,
      dayGap: 70,
      lift: Math.round((width / 390) * 44),
      // The upright picture is 390 wide with its horizon 300 down.
      horizon: Math.round((width / 390) * (300 - 44)),
    };
  }
  const land = Math.min(width - 72, 1240);
  const cardWidth = 138;
  return {
    cardWidth,
    cardHeight: 160,
    perRow: Math.max(3, Math.min(5, Math.floor(land / (cardWidth + 92)))),
    side: (width - land) / 2,
    path: 20,
    figure: 164,
    letter: 18,
    rowGap: 46,
    dayGap: 98,
    lift: Math.round(pictureHeight(width) * (50 / 800)),
    // The wide picture is 1280 by 800 with its horizon 330 down.
    horizon: Math.round(pictureHeight(width) * ((330 - 50) / 800)),
  };
}

/** How tall the wide landscape is drawn. A narrow tablet still gets hills. */
export function pictureHeight(width: number): number {
  return width < WIDE
    ? Math.round((width / 390) * 844)
    : Math.round(Math.max(600, width * (800 / 1280)));
}

/** A steady random number for a seed, so nothing jumps when it is redrawn. */
function randomFrom(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A smooth line through all the points, cut into steps of about 5 pixels. At
 * each point it heads the way its neighbours lie, and how hard it pulls that
 * way goes by the piece it is on, so a short piece after a long one does not
 * swing out into a loop.
 */
export function smooth(points: Point[]): PathPoint[] {
  const heading = points.map((_, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const far = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / far, y: (b.y - a.y) / far };
  });
  const line: PathPoint[] = [];
  let run = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    const from = points[i];
    const to = points[i + 1];
    const far = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.max(4, Math.ceil(far / 5));
    // A cubic Hermite curve between the two.
    const at = (t: number, axis: "x" | "y") =>
      (2 * t ** 3 - 3 * t ** 2 + 1) * from[axis] +
      (t ** 3 - 2 * t ** 2 + t) * far * heading[i][axis] +
      (3 * t ** 2 - 2 * t ** 3) * to[axis] +
      (t ** 3 - t ** 2) * far * heading[i + 1][axis];
    for (let step = i === 0 ? 0 : 1; step <= steps; step += 1) {
      const point = { x: at(step / steps, "x"), y: at(step / steps, "y") };
      const last = line[line.length - 1];
      if (last) run += Math.hypot(point.x - last.x, point.y - last.y);
      line.push({ ...point, at: run });
    }
  }
  return line;
}

/** Rows of at most `most`, as even as they come: seven is 3, 2 and 2. */
export function rowsOf<T>(items: T[], most: number): T[][] {
  const count = Math.ceil(items.length / most);
  const rows: T[][] = [];
  let from = 0;
  for (let row = 0; row < count; row += 1) {
    const size = Math.ceil((items.length - from) / (count - row));
    rows.push(items.slice(from, from + size));
    from += size;
  }
  return rows;
}

export function layOut(
  days: { day: string; stops: string[] }[],
  width: number,
): Board {
  const sizes = sizesFor(width);
  const { cardWidth, cardHeight, perRow, side, figure } = sizes;
  const phone = width < WIDE;
  const edge = side + (phone ? 12 : 26);
  // The bend at the end of a row comes out a little past the last card.
  const bend = {
    left: side + (phone ? 20 : 24),
    right: width - side - (phone ? 20 : 24),
  };

  type Placed = Omit<Card, "stand"> & { along: 1 | -1; last: boolean };
  const placed: Placed[] = [];
  const laid: { day: string; top: number; heading: Point; cards: Placed[] }[] =
    [];
  const points: Point[] = [];

  // The first row stands just below the horizon, its day's name on the hills.
  let y = sizes.horizon + (phone ? 6 : 24) + cardHeight / 2;
  let along: 1 | -1 = 1;
  let row = 0;

  for (const [index, { day, stops }] of days.entries()) {
    const rows = rowsOf(stops, perRow);
    const cards: Placed[] = [];
    const firstRowTop = y - cardHeight / 2;
    for (const [place, ids] of rows.entries()) {
      const start = along === 1 ? edge : width - edge;
      const inset = row === 0 ? 0 : phone ? 6 : 30;
      const from = start + along * (cardWidth / 2 + inset);
      const to = width - start - along * (cardWidth / 2 + (phone ? 12 : 20));
      // A short row leaves its free ground at the end or in the middle, by
      // turns, so two days with as many plans do not look alike.
      const reach = ids.length === perRow || row % 2 === 1 ? 1 : 0.7;
      const step =
        ids.length > 1 ? ((to - from) * reach) / (ids.length - 1) : 0;
      const alone = ids.length === 1 ? (to - from) * 0.18 : 0;
      for (const [column, id] of ids.entries()) {
        const card: Placed = {
          id,
          x: from + alone + step * column,
          y: y + (column % 2 === 1 ? (phone ? -5 : -10) : 0),
          along,
          last: column === ids.length - 1,
        };
        cards.push(card);
        placed.push(card);
      }
      const ends =
        index === days.length - 1 && place === rows.length - 1 ? null : place;
      const gap =
        cardHeight + (ends === rows.length - 1 ? sizes.dayGap : sizes.rowGap);
      y += ends === null ? cardHeight / 2 : gap;
      row += 1;
      along = along === 1 ? -1 : 1;
    }
    laid.push({
      day,
      top: index === 0 ? 0 : firstRowTop - (phone ? 62 : 88),
      heading: { x: edge + 4, y: firstRowTop - (phone ? 48 : 68) },
      cards,
    });
  }

  // Through the lower half of every card, and round a bend between rows.
  const through = cardHeight * 0.06;
  const bendFrom = (card: Placed, drop: number, next?: Point) => {
    const x = card.along === 1 ? bend.right : bend.left;
    // Half a circle where there is room for one, flatter where there is not.
    const deep = Math.min(
      drop / 2,
      Math.max(20, Math.abs(x - card.x)),
      Math.max(20, Math.abs(x - (next ?? card).x)),
    );
    return [-0.85, 0, 0.85].map((turn) => ({
      x: x - card.along * deep * (1 - Math.cos(turn)),
      y: card.y + through + (drop / 2) * (1 + Math.sin(turn)),
    }));
  };
  const first = placed[0] ?? { x: width / 2, y };
  points.push({ x: -40, y: first.y + cardHeight * 0.3 });
  for (const [index, card] of placed.entries()) {
    points.push({ x: card.x, y: card.y + through });
    const next = placed[index + 1];
    if (next && card.last)
      points.push(...bendFrom(card, next.y - card.y, next));
  }
  // After the last card it goes round once more, and off the board.
  const end = placed[placed.length - 1];
  const height = Math.round(y + cardHeight * 1.9);
  if (end) {
    points.push(...bendFrom(end, cardHeight * 1.15), {
      x: end.along === 1 ? -40 : width + 40,
      y: height - cardHeight * 0.1,
    });
  }
  const path = smooth(points);

  const nearest = (x: number, wantedY: number) =>
    path.reduce((best, point) =>
      Math.hypot(point.x - x, point.y - wantedY) <
      Math.hypot(best.x - x, best.y - wantedY)
        ? point
        : best,
    );
  const stands = new Map(
    placed.map((card, index) => {
      const next = placed[index + 1];
      // Between this card and the next, or in the bend after the last one of
      // a row, where she covers no more than the edge of its card.
      const beside = card.x + card.along * (cardWidth / 2 + figure * 0.17);
      const room = card.along === 1 ? width - side - beside : beside - side;
      const spot =
        next && !card.last
          ? { x: (card.x + next.x) / 2, y: card.y + through }
          : room > figure * 0.4
            ? { x: beside, y: card.y + through }
            : {
                x: card.along === 1 ? bend.right : bend.left,
                y: card.y + cardHeight * 0.56,
              };
      return [card.id, nearest(spot.x, spot.y)];
    }),
  );

  // A day's name goes as far left as it can without the path or her on it.
  const nameAt = (day: string, { x, y: top }: Point): Day["heading"] => {
    const wide = formatWeekday(day).length * sizes.letter + 18;
    const foot = top + (phone ? 36 : 44);
    // What reaches into the line the name is on, and how far to each side:
    // her, what is written under her feet, and the path.
    const inTheWay = [
      ...[...stands.values()].flatMap((stand) => [
        ...(stand.y > top && stand.y - figure < foot
          ? [{ x: stand.x, half: figure * 0.16 }]
          : []),
        ...(stand.y + 36 > top && stand.y < foot
          ? [{ x: stand.x, half: 40 }]
          : []),
      ]),
      ...path
        .filter((point) => point.y > top && point.y < foot)
        .map((point) => ({ x: point.x, half: sizes.path + 8 })),
    ];
    const covered = (from: number) =>
      Math.max(
        0,
        ...inTheWay.map(
          (other) =>
            Math.min(from + wide, other.x + other.half) -
            Math.max(from, other.x - other.half),
        ),
      );
    // Touching her a little is better than ending up on the far side.
    const cost = (from: number) => covered(from) + (from - x) * 0.08;
    let best = x;
    for (let at = x; at < width - x - wide; at += 4) {
      if (cost(at) < cost(best)) best = at;
    }
    return { x: best, y: top, width: wide };
  };

  const board: Board = {
    width,
    height,
    sizes,
    days: laid.map((day) => ({
      ...day,
      heading: nameAt(day.day, day.heading),
      cards: day.cards.map(({ id, x, y: cardY }) => ({
        id,
        x,
        y: cardY,
        stand: stands.get(id) as PathPoint,
      })),
    })),
    path,
    length: path[path.length - 1].at,
    trees: [],
  };
  return { ...board, trees: plant(board) };
}

/** Trees in the free spots: never on a card, a name, the path or her. */
function plant({ width, height, sizes, days, path }: Omit<Board, "trees">) {
  const random = randomFrom(width + days.length * 7);
  const cards = days.flatMap((day) => day.cards);
  const from = sizes.horizon + 40;
  const trees: Tree[] = [];
  // About one to every so much ground, and a limit on the looking.
  const wanted = Math.round(((height - from) * width) / 24000);
  for (
    let tries = 0;
    tries < wanted * 40 && trees.length < wanted;
    tries += 1
  ) {
    const x = random() * width;
    const y = from + random() * (height - from);
    const scale = 0.7 + random() * 0.45;
    const half = 17 * scale;
    const tall = 58 * scale;
    const taken =
      cards.some(
        (card) =>
          Math.abs(card.x - x) < sizes.cardWidth / 2 + half + 3 &&
          y > card.y - sizes.cardHeight / 2 - 4 &&
          y - tall < card.y + sizes.cardHeight / 2 + 8,
      ) ||
      cards.some(
        ({ stand }) =>
          Math.abs(stand.x - x) < 24 + half &&
          y > stand.y - sizes.figure &&
          y - tall < stand.y + 6,
      ) ||
      days.some(
        ({ heading }) =>
          x > heading.x - half - 6 &&
          x < heading.x + heading.width + half &&
          y > heading.y - 6 &&
          y - tall < heading.y + 46,
      ) ||
      path.some(
        (point) =>
          Math.abs(point.x - x) < sizes.path + half + 3 &&
          point.y + sizes.path > y - tall &&
          point.y - sizes.path < y + 5,
      ) ||
      trees.some((tree) => Math.hypot(tree.x - x, (tree.y - y) * 1.4) < 34);
    if (!taken) trees.push({ x, y, scale, pick: random() });
  }
  return trees.sort((a, b) => a.y - b.y);
}

/** Where the path is after walking this far. */
export function pointAt(path: PathPoint[], distance: number): PathPoint {
  let low = 0;
  let high = path.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (path[middle].at < distance) low = middle + 1;
    else high = middle;
  }
  return path[low];
}

/** The top of a hill, a gentle wave that differs from day to day. */
export function crest(x: number, width: number, seed: number): number {
  const t = x / width;
  return (
    Math.sin(t * Math.PI * 1.6 + seed * 2.1) * 12 +
    Math.sin(t * Math.PI * 4 + seed) * 4
  );
}

/** A crest as an SVG line from the left edge to the right one. */
export function crestLine(width: number, seed: number): string {
  const step = Math.max(12, width / 40);
  let line = "";
  for (let x = 0; x < width + step; x += step) {
    line += `${line ? "L" : "M"}${Math.round(x)} ${(22 + crest(x, width, seed)).toFixed(1)}`;
  }
  return line;
}
