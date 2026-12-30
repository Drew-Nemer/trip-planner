/**
 * Extra hairstyles and head coverings for the fashion-sketch figure, as SVG
 * path data in the figure's own space (see VIEW_BOX in croquis.ts).
 *
 * `back` paths go behind the head, `front` paths over the forehead and the
 * edge of the face, and `lines` are thin open strokes drawn last. Hair takes
 * the hair colour; a covering takes the colour of the piece.
 *
 * Some silhouettes are adapted from HumanForge Forge2D and re-fitted to this
 * head. Each of those is marked above its entry.
 *
 * HumanForge Forge2D: MIT License
 *
 * Copyright (c) 2026 humanforge contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

export type ExtraHairStyle =
  | "afro"
  | "pixie"
  | "lob"
  | "half-up"
  | "top-knot"
  | "space-buns"
  | "locs"
  | "side-braid"
  | "wavy"
  | "low-bun"
  | "fringe";

export type CoveringStyle =
  | "pom-beanie"
  | "trapper"
  | "earmuffs"
  | "beret"
  | "headscarf"
  | "hijab"
  | "wide-brim"
  | "cap";

export type ExtraHair = {
  label: string;
  back: string[];
  front: string[];
  lines?: string[];
};

export type HeadCovering = {
  label: string;
  /** Tested against a piece's name in lower case. */
  match: RegExp;
  back?: string[];
  front: string[];
  lines?: string[];
};

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

// croquis.ts keeps its path helpers to itself, so the few needed here are
// repeated: the same smoothing, measured from the head's centre line. Every
// path comes out as absolute "M" and "C" commands, the form the figure's own
// paths take, so a build can widen these the same way.

/** A point as [distance right of the head's centre line, y]. */
type Pt = readonly [number, number];
/** A point on a strand's centre line with the strand's half-width there. */
type Rib = readonly [number, number, number];

const CX = 120;
const round = (value: number) => Math.round(value * 10) / 10;

/** A smooth path through the points. A point listed twice makes a corner. */
function path(points: readonly Pt[], closed: boolean): string {
  const n = points.length;
  const get = (i: number) =>
    closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))];
  const x = (value: number) => round(CX + value);
  let d = `M${x(points[0][0])} ${round(points[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    if (p1[0] === p2[0] && p1[1] === p2[1]) continue;
    d += `C${x(p1[0] + (p2[0] - p0[0]) / 6)} ${round(p1[1] + (p2[1] - p0[1]) / 6)} ${x(p2[0] - (p3[0] - p1[0]) / 6)} ${round(p2[1] - (p3[1] - p1[1]) / 6)} ${x(p2[0])} ${round(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

const fill = (points: readonly Pt[]) => path(points, true);
const stroke = (points: readonly Pt[]) => path(points, false);
const flip = (points: readonly Pt[]): Pt[] =>
  points.map(([dx, y]) => [-dx, y] as const);
const corner = (dx: number, y: number): Pt[] => [
  [dx, y],
  [dx, y],
];

/** Mirrors the right half of an outline, top to bottom, onto the left. */
function sym(right: readonly Pt[]): Pt[] {
  return [...right, ...flip([...right].reverse().filter(([dx]) => dx !== 0))];
}

/** Both sides of the head: the points as given, then mirrored. */
const pair = (points: readonly Pt[], draw = fill) => [
  draw(points),
  draw(flip(points)),
];

/** Eight points round an oval, which the smoothing turns into one. */
function oval(dx: number, y: number, rx: number, ry = rx): Pt[] {
  return Array.from({ length: 8 }, (_, i) => {
    const turn = (i / 8) * Math.PI * 2;
    return [dx + Math.sin(turn) * rx, y - Math.cos(turn) * ry] as const;
  });
}

/**
 * The edge of a round mass of hair, softly uneven, from the crown down the
 * right side. `until` is how far round it goes: 1 reaches the bottom.
 */
function cloudEdge(y: number, rx: number, ry: number, until = 1): Pt[] {
  const steps = Math.round(24 * until);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const turn = (i / 24) * Math.PI;
    const reach = 1 + 0.022 * Math.cos(turn * 9) + 0.016 * Math.cos(turn * 14);
    return [
      round(Math.sin(turn) * rx * reach),
      round(y - Math.cos(turn) * ry * reach),
    ] as const;
  });
}

/** The outline of a hanging strand: square where it starts, round at its tip. */
function rope(ribs: readonly Rib[]): Pt[] {
  const near: Pt[] = [];
  const far: Pt[] = [];
  ribs.forEach(([dx, y, half], i) => {
    const before = ribs[Math.max(0, i - 1)];
    const after = ribs[Math.min(ribs.length - 1, i + 1)];
    const run = after[0] - before[0];
    const fall = after[1] - before[1];
    const length = Math.hypot(run, fall) || 1;
    near.push([dx + (fall / length) * half, y - (run / length) * half]);
    far.push([dx - (fall / length) * half, y + (run / length) * half]);
  });
  const [tipX, tipY, tipHalf] = ribs[ribs.length - 1];
  const [fromX, fromY] = ribs[ribs.length - 2];
  const length = Math.hypot(tipX - fromX, tipY - fromY) || 1;
  const tip: Pt = [
    tipX + ((tipX - fromX) / length) * tipHalf * 1.2,
    tipY + ((tipY - fromY) / length) * tipHalf * 1.2,
  ];
  far.reverse();
  return [near[0], ...near, tip, ...far, far[far.length - 1]];
}

// ---------------------------------------------------------------------------
// Hair
// ---------------------------------------------------------------------------

// The hairline on the skull, the same one the seven built-in styles wear.
const CAP = fill(
  sym([
    [0, 11.5],
    [13.5, 13.5],
    [20.5, 29],
    [20, 47],
    [16.5, 40],
    [11, 27],
    [0, 23.5],
  ]),
);
// The hairline with the parting off to one side and a soft sweep across.
const SIDE_CAP = fill([
  [0, 11.5],
  [13.5, 13.5],
  [20.5, 29],
  [20, 47],
  [16.5, 40],
  [12.5, 30],
  [4.5, 24.6],
  [-6, 22.4],
  [-11.5, 27],
  [-16.5, 40],
  [-20, 47],
  [-20.5, 29],
  [-13.5, 13.5],
]);
const PART = stroke([
  [0, 12],
  [-1, 24],
]);
const SIDE_PART = stroke([
  [-5, 12.2],
  [-6, 22.4],
]);
// Hair drawn up off the temples towards the crown.
const SWEPT = pair(
  [
    [16, 30],
    [9.5, 19],
    [2.5, 13],
  ],
  stroke,
);

const LONG_BACK = fill(
  sym([
    [0, 11],
    [15, 13],
    [23, 32],
    [25.5, 66],
    [28.5, 104],
    [26, 138],
    [13, 146],
    [0, 141],
  ]),
);
const LONG_LOCKS = pair([
  [17, 44],
  [23, 74],
  [26.5, 108],
  [24, 138],
  [16.5, 142],
  [18.8, 108],
  [17.5, 76],
]);

// Where the strands of a plait cross. It narrows there and swells between.
const CROSSINGS: Rib[] = [
  [21, 62, 4.3],
  [21.6, 72, 4.3],
  [21.8, 82, 4.3],
  [21.8, 92, 4.2],
  [21.7, 102, 4],
  [21.2, 112, 3.7],
];
const PLAIT: Rib[] = [
  [18.6, 45, 2.2],
  [20.2, 55, 4],
  ...CROSSINGS.flatMap(([dx, y, half]): Rib[] => [
    [dx, y, half],
    [dx, y + 5, half + 0.6],
  ]),
  [20.8, 122, 2.6],
  [20.7, 127, 3.2],
];
// The edge of an afro, from the crown down to the ear.
const AFRO_EDGE = cloudEdge(26.5, 31, 30, 0.8);

/**
 * Every style brings its own hairline in `front`, so the figure's built-in
 * cap is not drawn with any of these.
 */
export const EXTRA_HAIR: Record<ExtraHairStyle, ExtraHair> = {
  // Adapted from HumanForge Forge2D (MIT)
  afro: {
    label: "Afro",
    back: [fill(sym(cloudEdge(26.5, 31, 30)))],
    // One mass round the face, so the only line inside it is the hairline.
    front: [
      fill(
        sym([
          ...AFRO_EDGE,
          AFRO_EDGE[AFRO_EDGE.length - 1],
          [16.4, 44],
          [16.7, 38],
          [15.6, 31.5],
          [12, 26.4],
          [0, 23.2],
        ]),
      ),
    ],
    lines: [
      [-21, 9],
      [16, 4],
      [-27, 29],
      [23.5, 25],
      [-4, 2.5],
    ].map(([dx, y]) =>
      stroke([
        [dx, y],
        [dx + 2.2, y - 1.6],
        [dx + 3.9, y + 0.3],
        [dx + 2.7, y + 2.2],
      ]),
    ),
  },

  pixie: {
    label: "Pixie cut",
    back: [],
    front: [
      fill([
        [0, 10.5],
        [13.5, 12.2],
        [21, 26],
        [21, 38],
        ...corner(19.6, 46.5),
        [17.2, 40],
        [15.6, 31],
        [9, 23.6],
        [-2, 25.4],
        [-10.5, 29.4],
        ...corner(-16.8, 35.2),
        [-18.2, 41],
        ...corner(-19.8, 46.5),
        [-21, 38],
        [-21, 26],
        [-13.5, 12.2],
      ]),
    ],
    lines: [
      stroke([
        [8.5, 13],
        [3, 19],
        [-8, 26],
      ]),
      stroke([
        [13, 16],
        [12, 20.5],
        [9.5, 23.2],
      ]),
    ],
  },

  lob: {
    label: "Long bob",
    back: [
      fill(
        sym([
          [0, 11],
          [15, 13],
          [23.5, 32],
          [26, 60],
          [26.5, 82],
          [25.4, 93],
          ...corner(22, 98),
          [0, 95],
        ]),
      ),
    ],
    front: [
      SIDE_CAP,
      ...pair([
        [17, 43],
        [22.5, 62],
        [25.3, 80],
        [24.8, 92],
        ...corner(22.2, 98.5),
        ...corner(15.4, 97.5),
        [16.4, 78],
        [17.4, 58],
      ]),
    ],
    lines: [SIDE_PART],
  },

  // Adapted from HumanForge Forge2D (MIT)
  "half-up": {
    label: "Half-up bun",
    back: [LONG_BACK, fill(oval(0, 5, 7.5))],
    front: [CAP, ...LONG_LOCKS],
    lines: SWEPT,
  },

  "top-knot": {
    label: "Top knot",
    back: [
      fill(
        sym([
          [0, -5.5],
          [5.6, -4],
          [7.8, 1.5],
          [5.8, 7.4],
          [3.6, 10.4],
          [4.2, 13.5],
          [0, 14.5],
        ]),
      ),
    ],
    front: [CAP],
    lines: [
      ...SWEPT,
      stroke([
        [-4.6, 2.6],
        [0, -1],
        [4.8, 1.6],
      ]),
    ],
  },

  // Adapted from HumanForge Forge2D (MIT)
  "space-buns": {
    label: "Space buns",
    back: pair(oval(13.5, 8.5, 7.3)),
    front: [CAP],
    lines: [
      PART,
      ...pair(
        [
          [9.5, 7],
          [13.5, 4.4],
          [17.8, 6.6],
        ],
        stroke,
      ),
    ],
  },

  locs: {
    label: "Locs",
    back: [
      fill(
        sym([
          [0, 10.5],
          [15, 12.5],
          [23.5, 30],
          [26, 58],
          [27.5, 84],
          ...corner(28, 100),
          [0, 98],
        ]),
      ),
    ],
    front: [
      ...pair(
        rope([
          [21, 36, 2.2],
          [27, 60, 2.3],
          [30, 86, 2.3],
          [31.3, 112, 2.1],
        ]),
      ),
      ...pair(
        rope([
          [20, 40, 2.2],
          [23.4, 68, 2.3],
          [24.6, 98, 2.3],
          [24.3, 132, 2.1],
        ]),
      ),
      ...pair(
        rope([
          [18.2, 40, 2.2],
          [18.6, 66, 2.3],
          [18.2, 96, 2.3],
          [17.4, 124, 2.1],
        ]),
      ),
      CAP,
    ],
    lines: [
      PART,
      ...pair(
        [
          [6.5, 13],
          [7.5, 24.6],
        ],
        stroke,
      ),
      ...pair(
        [
          [12.5, 14.5],
          [14, 31.5],
        ],
        stroke,
      ),
    ],
  },

  "side-braid": {
    label: "Side braid",
    back: [
      fill([
        [0, 11],
        [15, 13],
        [23, 32],
        [24, 54],
        [21, 68],
        [13, 74],
        [0, 70],
        [-13, 62],
        [-20.5, 48],
        [-22, 30],
        [-15, 13],
      ]),
    ],
    front: [fill(rope(PLAIT)), CAP],
    lines: [
      PART,
      ...CROSSINGS.map(([dx, y, half]) =>
        stroke([
          [dx - half, y],
          [dx, y + 4],
          [dx + half, y],
        ]),
      ),
    ],
  },

  wavy: {
    label: "Long waves",
    back: [
      fill(
        sym([
          [0, 10.5],
          [15.5, 12.5],
          [24, 30],
          [26.5, 50],
          [25, 66],
          [29, 82],
          [27, 100],
          [31, 116],
          [28.5, 132],
          [27, 146],
          [13, 151],
          [0, 146],
        ]),
      ),
    ],
    front: [
      CAP,
      ...pair([
        [17, 44],
        [24, 56],
        [23.4, 70],
        [28.6, 84],
        [27.4, 100],
        [31.6, 114],
        [29.6, 130],
        [25.5, 145],
        [19, 138],
        [20.6, 122],
        [16.8, 106],
        [18.6, 91],
        [15.2, 77],
        [16.6, 61],
      ]),
    ],
    lines: [PART],
  },

  "low-bun": {
    label: "Low bun",
    back: [
      fill(
        sym([
          [0, 12],
          [14, 14],
          [20.5, 30],
          [20.2, 46],
          [17.4, 54],
          [0, 57],
        ]),
      ),
      fill(oval(12, 65, 8.5)),
    ],
    front: [CAP],
    lines: [
      PART,
      stroke([
        [11.8, 68.4],
        [15.2, 65],
        [18.6, 66.8],
      ]),
    ],
  },

  fringe: {
    label: "Full fringe",
    back: [
      fill(
        sym([
          [0, 11],
          [15, 13],
          [23, 32],
          [25.5, 60],
          [26, 80],
          ...corner(24, 92),
          [0, 90],
        ]),
      ),
    ],
    front: [
      fill(
        sym([
          [0, 11],
          [14, 13],
          [21, 29],
          [20.5, 47],
          [17, 41.5],
          ...corner(16.2, 36),
          [8.5, 35],
          [0, 34.6],
        ]),
      ),
      ...pair([
        [17, 44],
        [22.5, 64],
        [24.8, 80],
        ...corner(23.5, 92.5),
        ...corner(16, 93.5),
        [16.6, 76],
        [17.2, 58],
      ]),
    ],
    lines: [
      stroke([
        [-9.6, 29.5],
        [-10, 34.6],
      ]),
      stroke([
        [-3, 27.5],
        [-3.2, 34.2],
      ]),
      stroke([
        [4, 28.5],
        [4.3, 34.3],
      ]),
      stroke([
        [10.6, 30],
        [11, 34.8],
      ]),
    ],
  },
};

// ---------------------------------------------------------------------------
// Head coverings
// ---------------------------------------------------------------------------

/**
 * Listed so that the first match wins: the particular hats come before the
 * plain cap. Test a name against these before the figure's own "beanie",
 * "hat", "cap" and "scarf" words, which several of these names also contain.
 */
export const HEAD_COVERINGS: Record<CoveringStyle, HeadCovering> = {
  "pom-beanie": {
    label: "Pom-pom beanie",
    // A pom or bobble only counts when a hat is named with it.
    match:
      /\b(?:pom(?:[- ]?pom)?s?|bobble)\b.*\b(?:beanie|hat|toque|cap)|\b(?:beanie|hat|toque|cap)s?\b.*\b(?:pom(?:[- ]?pom)?s?|bobble)\b/,
    // The pom, the crown, then the turned-up cuff with its ribs.
    front: [
      fill(oval(0, 0.5, 6.3)),
      fill(
        sym([[0, 5.5], [12.5, 8], [20, 19], ...corner(21.8, 29), [0, 25.5]]),
      ),
      fill(
        sym([
          [0, 21.8],
          [12, 23],
          ...corner(22, 25.8),
          ...corner(22.6, 34.2),
          [12, 31.6],
          [0, 30.4],
        ]),
      ),
    ],
    lines: [-18, -12, -6, 0, 6, 12, 18].map((dx) =>
      stroke([
        [dx, 23.2 + Math.abs(dx) * 0.11],
        [dx * 1.03, 29.2 + Math.abs(dx) * 0.16],
      ]),
    ),
  },

  trapper: {
    label: "Trapper hat",
    match: /trapper|ushanka|(?:aviator|bomber) hat|ear[- ]?flaps?/,
    // The ear flaps, the crown over their tops, then the flap across the brow.
    front: [
      ...pair([
        [14.5, 27],
        [23, 26],
        [25.6, 44],
        [24.6, 60],
        [21, 68],
        [17, 63.5],
        [15.8, 46],
      ]),
      fill(sym([[0, 6], [13, 8], [20.8, 19], ...corner(22.3, 30), [0, 27]])),
      fill(
        sym([
          [0, 18.4],
          [10, 19.2],
          [16.4, 21.8],
          [18, 26.5],
          ...corner(18, 32),
          [9, 30.8],
          [0, 30.2],
        ]),
      ),
    ],
    lines: [
      stroke([
        [0, 6.2],
        [0, 18.4],
      ]),
      ...pair(
        [
          [18.6, 34],
          [19.2, 48],
          [19.6, 61],
        ],
        stroke,
      ),
    ],
  },

  earmuffs: {
    label: "Earmuffs",
    match: /ear[- ]?muffs?/,
    // The band over the crown, its ends under the two pads.
    front: [
      fill([
        ...corner(-22.8, 40),
        [-22, 25],
        [-13.5, 11.6],
        [0, 8.6],
        [13.5, 11.6],
        [22, 25],
        ...corner(22.8, 40),
        ...corner(20.2, 40),
        [19.6, 26],
        [12, 13.9],
        [0, 11.3],
        [-12, 13.9],
        [-19.6, 26],
        ...corner(-20.2, 40),
      ]),
      ...pair(oval(21.6, 44.5, 5.6, 7.6)),
    ],
  },

  beret: {
    label: "Beret",
    match: /\bberets?\b/,
    // The stalk, then the beret, worn tilted and low on one side.
    front: [
      fill([
        ...corner(1.4, 1.2),
        ...corner(3.8, 1.5),
        ...corner(4, 5.5),
        ...corner(1.2, 5.3),
      ]),
      fill([
        [-18.5, 21],
        [-22.5, 15],
        [-16.5, 7.5],
        [-3, 3.5],
        [12, 4],
        [24, 9.5],
        [28.5, 18.5],
        [25.5, 26],
        [20, 28.5],
        [12, 23],
        [0, 19.5],
        [-10, 19.5],
      ]),
    ],
    lines: [
      stroke([
        [-17, 17.5],
        [-4, 15.5],
        [10, 17.5],
        [21, 24],
      ]),
    ],
  },

  headscarf: {
    label: "Headscarf",
    // Not a neckerchief, and not a bandana unless it is said to be on the head.
    match: /head[- ]?scar(?:f|ves)|\bkerchiefs?\b|babushka|head bandana/,
    // The cloth behind the jaw and the neck.
    back: [
      fill(
        sym([
          [0, 40],
          [20, 42],
          [21.5, 56],
          [15, 70],
          [8, 77],
          [0, 78],
        ]),
      ),
    ],
    // Round the face to a knot under the chin, then the two ends.
    front: [
      fill(
        sym([
          [0, 9.2],
          [14.5, 11.2],
          [22.3, 27],
          [22.6, 46],
          [19.2, 59],
          [11, 68],
          ...corner(2, 73.5),
          [3.5, 67.6],
          [8.5, 63.5],
          [14.6, 53],
          [15.8, 44],
          [16, 36],
          [14, 28],
          [8.5, 22],
          [0, 20.5],
        ]),
      ),
      fill([
        ...corner(0.5, 74.5),
        ...corner(4, 75.5),
        ...corner(10.5, 90),
        ...corner(4, 92.5),
      ]),
      fill([
        ...corner(-0.5, 74.5),
        ...corner(-4, 75.5),
        ...corner(-9.5, 88),
        ...corner(-3.5, 91),
      ]),
      fill(oval(0, 73, 4.2, 3.2)),
    ],
    lines: [
      stroke([
        [-19, 30],
        [-20.2, 44],
        [-17.5, 57],
      ]),
      stroke([
        [19, 30],
        [20.2, 44],
        [17.5, 57],
      ]),
    ],
  },

  // Adapted from HumanForge Forge2D (MIT)
  hijab: {
    label: "Hijab",
    match: /hijab|khimar|shayla/,
    // One piece from the crown to the chest, worn with no hair showing. The
    // second outline runs the other way round, which leaves the face open.
    front: [
      fill(
        sym([
          [0, 8.6],
          [13, 10.4],
          [21.5, 22],
          [23.6, 38],
          [23, 54],
          [21.5, 66],
          [24, 76],
          [30, 86],
          [33.5, 98],
          [30, 110],
          [16, 115.5],
          [0, 117],
        ]),
      ) +
        fill(
          sym([
            [0, 25],
            [8.5, 26.4],
            [14, 32.5],
            [15.8, 42],
            [14.6, 52.5],
            [9, 62.6],
            [0, 67.6],
          ]).reverse(),
        ),
    ],
    lines: [
      stroke([
        [-15.5, 59],
        [-8, 69.5],
        [0, 72.6],
        [8, 69.5],
        [15.5, 59],
      ]),
      stroke([
        [-9, 75],
        [-13, 93],
        [-11, 112],
      ]),
      stroke([
        [8, 75.5],
        [13.5, 94],
        [12.5, 112.5],
      ]),
    ],
  },

  "wide-brim": {
    label: "Wide-brim hat",
    match: /wide[- ]?brim|brimmed hat|sun[- ]?hat|fedora|floppy hat|panama hat/,
    // The brim, then the pinched crown, with a line for the band.
    front: [
      fill(
        sym([
          [0, 23.5],
          [18, 24],
          [32, 27.5],
          ...corner(37.2, 32.5),
          [30, 35.5],
          [16, 37],
          [0, 37.2],
        ]),
      ),
      fill(
        sym([
          [0, 7.6],
          [5, 5.8],
          [12.5, 6.4],
          [17, 14],
          ...corner(18.6, 27.2),
          [0, 29.6],
        ]),
      ),
    ],
    lines: [
      stroke([
        [-18, 21.5],
        [0, 23.8],
        [18, 21.5],
      ]),
    ],
  },

  cap: {
    label: "Baseball cap",
    // Any cap that none of the coverings above, nor a beanie, has claimed.
    match:
      /^(?!.*(?:beanie|toque|beret|hijab|trapper|ushanka|ear[- ]?flap|bobble|\bpom)).*(?:baseball|snapback|\bcap\b)/,
    // The crown, the peak below it, and the button on top.
    front: [
      fill(
        sym([[0, 8], [13.5, 10], [20.6, 21], ...corner(21.2, 30.5), [0, 28.5]]),
      ),
      fill([
        ...corner(-20.5, 30),
        [0, 27.6],
        ...corner(20.5, 30),
        [24, 33.6],
        [13, 37],
        [0, 37.8],
        [-13, 37],
        [-24, 33.6],
      ]),
      fill(oval(0, 8, 1.5, 1.2)),
    ],
    lines: [
      stroke([
        [0, 9.2],
        [0, 27.6],
      ]),
      ...pair(
        [
          [9, 10.2],
          [13.6, 19],
          [14.6, 28.8],
        ],
        stroke,
      ),
    ],
  },
};
