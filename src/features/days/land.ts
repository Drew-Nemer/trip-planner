/**
 * Where everything on a day's screen stands. One day is one screen wide and
 * the path runs on through all of them, so the days are laid out together.
 * Places are written the way the scene was drawn: a day is 390 across, the
 * sky ends at 165 and her feet are at 612. The page stretches that to fit.
 */
export const DAY = 390;
export const SKY = 165;
const FEET = 612;
/** From the sky to her feet, and how much of that lies above a height. */
export const TALL = FEET - SKY;
export const shareDown = (y: number) => (y - SKY) / TALL;

/** Below here the ground is dry. Water reaches further down than hills do. */
export type Shore = "land" | "water";

export type Size = "far" | "middle" | "near";

/** Where a card stands: its middle, and the ground under it. */
export type Spot = { x: number; foot: number; size: Size };

export type DayShape = {
  /** Cards for what comes before the heading, the first of them first. */
  before: Spot[];
  /** How many more there were before the ones with a card. */
  earlier: number;
  /** Cards for what comes after it. */
  after: Spot[];
  /** How many more there are after the ones with a card. */
  later: number;
  /** The heading plan's own card. On a phone it often has no room. */
  own: { spot: Spot; onPhone: boolean } | null;
  /** Where she stands. */
  she: number;
  /** The suitcase, by its middle and its foot. */
  bag: { x: number; foot: number } | null;
  bagWide: { x: number; foot: number } | null;
  /** Cards stand so close that a name gets two lines at the most. */
  tight: boolean;
};

export type DayCount = {
  before: number;
  heading: boolean;
  after: number;
  /** The day is behind her: every plan on it comes before now. */
  over: boolean;
};

const FEET_OF: Record<Shore, Record<Size, number>> = {
  land: { far: 372, middle: 482, near: 605 },
  water: { far: 426, middle: 522, near: 625 },
};
/** By the water, with no card behind it, a card stands further back. */
const BACK = 505;
const LEFT: Record<Size, number> = { far: 60, middle: 112, near: 64 };
const RIGHT: Record<Size, number> = { far: 326, middle: 304, near: 322 };

/** At most this many cards on either side of her. */
const CARDS = 3;
/** The suitcase takes the front place on the right. */
const CARDS_BESIDE_BAG = 2;

/** Which places are taken when this many cards share a side, near one last. */
const LINE: Size[][] = [
  [],
  ["near"],
  ["middle", "near"],
  ["far", "middle", "near"],
];

export function shapeOf(
  { before, heading, after, over }: DayCount,
  shore: Shore = "land",
): DayShape {
  const line = (side: Record<Size, number>, sizes: Size[]): Spot[] =>
    sizes.map((size) => ({
      x: side[size],
      foot:
        shore === "water" && size === "middle" && !sizes.includes("far")
          ? BACK
          : FEET_OF[shore][size],
      size,
    }));

  if (over && heading) {
    // A day gone by closes with its last plan, so nothing comes after her.
    const shown = Math.min(before + 1, CARDS);
    const spots = line(LEFT, LINE[shown]);
    const own = spots[shown - 1];
    return {
      before: spots.slice(0, -1),
      earlier: before - (shown - 1),
      after: [],
      later: after,
      own: { spot: own, onPhone: true },
      she: 214,
      bag: null,
      bagWide: null,
      tight: shore === "water" && shown === CARDS,
    };
  }

  const left = line(LEFT, LINE[Math.min(before, CARDS)]);
  const first = before === 0;
  // Read away from her: what is next stands nearest.
  const places: Size[] = first
    ? heading
      ? ["middle", "far"]
      : ["near", "middle", "far"]
    : ["middle", "far"];
  const right = line(
    RIGHT,
    places.slice(0, Math.min(after, first ? CARDS : CARDS_BESIDE_BAG)),
  );

  return {
    before: left,
    earlier: before - left.length,
    after: right,
    later: after - right.length,
    own: !heading
      ? null
      : first || right.length > 0
        ? { spot: line(RIGHT, ["near"])[0], onPhone: first }
        : { spot: { x: 334, foot: 568, size: "near" }, onPhone: false },
    she: !first
      ? right.length
        ? 206
        : 214
      : right.length || heading
        ? 160
        : 200,
    bag: first
      ? heading || right.length
        ? { x: 52, foot: 572 }
        : { x: 338, foot: 556 }
      : { x: 338, foot: right.length ? 568 : 556 },
    bagWide: first
      ? { x: 60, foot: 560 }
      : right.length === 0
        ? { x: 352, foot: 420 }
        : right.length === 1
          ? { x: 338, foot: 372 }
          : left.length < CARDS
            ? { x: 52, foot: 372 }
            : null,
    tight:
      shore === "water" &&
      (left.length === CARDS || right.some(({ size }) => size === "far")),
  };
}

/* ---- The path ------------------------------------------------------------ */

/** Across, down, and how wide the path is there. */
type Bend = [x: number, y: number, wide: number];

/** The ways into a day and out of it, from the back to where she stands. */
const IN: Record<Shore, { high: Bend[]; low: Bend[] }> = {
  land: {
    high: [
      [6, 350, 17],
      [66, 358, 19],
      [116, 388, 25],
      [104, 438, 35],
      [66, 498, 49],
      [82, 562, 68],
      [170, 612, 88],
    ],
    low: [
      [0, 508, 52],
      [62, 528, 58],
      [116, 578, 74],
      [196, 616, 88],
    ],
  },
  water: {
    high: [
      [0, 424, 28],
      [66, 436, 32],
      [104, 474, 42],
      [74, 526, 56],
      [92, 580, 74],
      [180, 618, 90],
    ],
    low: [
      [0, 508, 52],
      [62, 528, 58],
      [116, 578, 74],
      [196, 616, 88],
    ],
  },
};
const OUT: Record<Shore, { low: Bend[]; cards: Bend[]; bag: Bend[] }> = {
  land: {
    low: [
      [272, 606, 85],
      [340, 552, 65],
    ],
    // Winds past three cards.
    cards: [
      [300, 584, 76],
      [342, 516, 54],
      [304, 456, 40],
      [252, 414, 30],
      [276, 374, 22],
      [352, 348, 16],
    ],
    // Keeps to the edge, round the suitcase.
    bag: [
      [300, 590, 78],
      [342, 524, 56],
      [340, 454, 39],
      [330, 398, 27],
      [352, 362, 19],
    ],
  },
  water: {
    low: [
      [276, 606, 85],
      [340, 552, 65],
    ],
    cards: [
      [300, 588, 76],
      [340, 530, 56],
      [300, 478, 42],
      [332, 438, 32],
    ],
    bag: [
      [300, 588, 76],
      [340, 530, 56],
      [300, 478, 42],
      [332, 438, 32],
    ],
  },
};

export type PathPoint = {
  x: number;
  y: number;
  wide: number;
  /** How far along, counted in path widths, so far away takes as long. */
  at: number;
  /** Across the path, one width long. */
  nx: number;
  ny: number;
};

/** How much the ground is tipped away: down the screen is further than it looks. */
const TIP = 0.42;
const SAMPLES = 440;

/**
 * The path through every day. Two days meet high, at the back of the scene,
 * when either has cards standing along that way, and low otherwise.
 */
export function pathThrough(
  shapes: DayShape[],
  /** What the ground is like on each of the days. */
  shores: Shore[] = [],
): PathPoint[] {
  const winds = (cards: Spot[]) => cards.some(({ size }) => size !== "near");
  const comesHigh = (shape: DayShape) => winds(shape.before);
  const goesHigh = (shape: DayShape) => winds(shape.after);

  const bends = shapes.flatMap((shape, index) => {
    const shore = shores[index] ?? "land";
    const before = shapes[index - 1];
    const after = shapes[index + 1];
    const highIn = comesHigh(shape) || Boolean(before && goesHigh(before));
    const highOut = goesHigh(shape) || Boolean(after && comesHigh(after));
    const way = [
      ...IN[shore][highIn ? "high" : "low"],
      ...OUT[shore][!highOut ? "low" : goesHigh(shape) ? "cards" : "bag"],
    ];
    const [startX, startY, startWide] = way[0];
    if (!before) way.unshift([startX - 70, startY - 6, startWide * 0.94]);
    if (!after) {
      way.push(
        highOut
          ? [DAY + 6, way[way.length - 1][1] - 8, way[way.length - 1][2] * 0.9]
          : [DAY, 508, 52],
        highOut
          ? [
              DAY + 80,
              way[way.length - 1][1] - 16,
              way[way.length - 1][2] * 0.8,
            ]
          : [DAY + 70, 500, 50],
      );
    }
    return way.map(([x, y, wide]): Bend => [x + index * DAY, y, wide]);
  });
  return smooth(bends, SAMPLES * shapes.length);
}

/** One soft line through all the bends. */
function smooth(bends: Bend[], samples: number): PathPoint[] {
  const last = bends.length - 1;
  const bend = (i: number) => bends[Math.max(0, Math.min(last, i))];
  const points: PathPoint[] = [];
  let at = 0;
  for (let n = 0; n <= samples; n++) {
    const along = (n / samples) * last;
    const i = Math.min(last - 1, Math.floor(along));
    const t = along - i;
    const [a, b, c, d] = [bend(i - 1), bend(i), bend(i + 1), bend(i + 2)];
    const [x, y, wide] = [0, 1, 2].map(
      (q) =>
        0.5 *
        (2 * b[q] +
          (c[q] - a[q]) * t +
          (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
          (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t),
    );
    const from = points[n - 1];
    if (from) at += Math.hypot(x - from.x, (y - from.y) / TIP) / wide;
    points.push({ x, y, wide, at, nx: 0, ny: 0 });
  }
  points.forEach((point, n) => {
    const from = points[Math.max(0, n - 3)];
    const to = points[Math.min(samples, n + 3)];
    const [gx, gy] = [to.x - from.x, (to.y - from.y) / TIP];
    const long = Math.hypot(gx, gy) || 1;
    point.nx = (-gy / long) * point.wide;
    point.ny = (gx / long) * TIP * point.wide;
  });
  return points;
}

/** The first point at least this far along. */
export function indexAt(path: PathPoint[], at: number): number {
  let low = 0;
  let high = path.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (path[middle].at < at) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Where on the path she stands on each day: at the front, under her feet. */
export function standsOn(path: PathPoint[], shapes: DayShape[]): PathPoint[] {
  return shapes.map(({ she }, index) => {
    const x = index * DAY + she;
    const front = path.filter(({ y }) => y > 570);
    return front.reduce((best, point) =>
      Math.abs(point.x - x) < Math.abs(best.x - x) ? point : best,
    );
  });
}
