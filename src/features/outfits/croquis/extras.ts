/**
 * Everything worn beside clothes: hats, glasses, jewellery, ties, scarves,
 * gloves and what goes round a leg. One entry is all a new one needs: what it
 * is called, the words that name it, the place it takes on her, and its
 * drawing. Pieces at different places are worn together, so a tiara, drops,
 * a choker, opera gloves and an anklet are one look.
 */

import type { Paint, Shape } from "./croquis";
import {
  arm,
  at,
  both,
  CX,
  circle,
  corner,
  flip,
  legRib,
  type Pt,
  paint,
  path,
  type Rib,
  seam,
  sym,
  tube,
} from "./geometry";
import { type CoveringStyle, HEAD_COVERINGS } from "./hair-extra";

/** Where on her it is worn. One piece to a place, except what `MANY` lists. */
export type Place =
  | "head"
  | "hair"
  | "eyes"
  | "ears"
  | "neck"
  | "scarf"
  | "tie"
  | "chest"
  | "braces"
  | "waist"
  | "wrist"
  | "watch"
  | "hands"
  | "finger"
  | "shins"
  | "ankle";
/** Places that hold several at once: rings, bracelets, necklaces. */
export const MANY: ReadonlySet<Place> = new Set(["finger", "wrist", "neck"]);

/** When it is drawn, back to front. */
export type Turn =
  | "skin"
  | "shins"
  | "shirt"
  | "waist"
  | "over"
  | "hands"
  | "face"
  | "head"
  | "last";

export type Extra = {
  /** On a choice in the "change it" sheet. */
  label: string;
  /** In a piece's name: "Gold choker". */
  noun: string;
  place: Place;
  turn: Turn;
  /** The words that name it. The first entry that matches wins. */
  match: RegExp;
  draw: (look: Paint, clear: boolean) => Shape[];
};

const GOLD = "#c9a24d";
const PEARL = "#f3eee6";
const plain = (color: string): Paint => ({ color, colorKnown: true });
const DARK = plain("#3a322d");

const own = (look: Paint, ...outlines: (readonly Pt[])[]) =>
  outlines.map((points) => paint(points, look));
const pair = (look: Paint, points: Pt[]) => own(look, ...both(points));
const seams = (...lines: (readonly Pt[])[]) =>
  lines.map((points) => seam(points));
const pairSeams = (points: Pt[]) => seams(...both(points));
/** A cord or chain: a line in the piece's own colour. */
const cord = (color: string, points: readonly Pt[], width: number): Shape =>
  seam(points, { stroke: color, strokeWidth: width, line: "none" });
const bead = (x: number, y: number, r: number, color: string): Shape => ({
  d: circle(x, y, r),
  fill: color,
  line: "detail",
});

/** A ribbon bow. `tails` is how far its ends hang down. */
export function bow(
  look: Paint,
  x: number,
  y: number,
  size: number,
  tails = 0,
): Shape[] {
  const p = (dx: number, dy: number): Pt => [x + dx * size, y + dy * size];
  const side = (points: Pt[], left: boolean): Pt[] =>
    left ? points.map(([px, py]) => [2 * x - px, py] as const) : points;
  const loop: Pt[] = [
    ...corner(...p(0.12, 0)),
    p(0.62, -0.5),
    p(1, -0.34),
    p(1.02, 0.3),
    p(0.62, 0.44),
  ];
  const tail: Pt[] = [
    ...corner(...p(-0.04, 0.1)),
    ...corner(...p(0.24, 0.06)),
    [x + size * 0.42 + tails * 0.16, y + tails * 0.6],
    ...corner(x + size * 0.5 + tails * 0.12, y + tails),
    ...corner(x + size * 0.12 + tails * 0.1, y + tails * 0.94),
  ];
  return [
    ...(tails ? own(look, side(tail, true), side(tail, false)) : []),
    ...own(look, side(loop, true), side(loop, false)),
    ...own(look, [
      p(-0.17, -0.2),
      p(0.17, -0.2),
      p(0.17, 0.22),
      p(-0.17, 0.22),
    ]),
  ];
}

/** Two lenses in frames: dark glass, or clear for reading. */
function glasses(lens: Pt[] | string, bridge: Pt[], arms = 15.4) {
  return (look: Paint, clear: boolean): Shape[] => {
    // Frames nobody named a colour for are dark, or they wouldn't show.
    const frames = look.colorKnown ? look.color : "#3a322d";
    const outlines =
      typeof lens === "string"
        ? [
            lens,
            lens.replace(
              /^M([\d.]+)/,
              (_, x) => `M${2 * CX - Number(x) - 12.4}`,
            ),
          ]
        : both(lens).map((points) => path(points));
    return [
      ...outlines.flatMap((d): Shape[] =>
        clear
          ? [
              { d, fill: "#ffffff", opacity: 0.35, line: "none" },
              { d, stroke: frames, strokeWidth: 1.5, line: "none" },
            ]
          : [{ ...paint([[0, 0]], look, { opacity: 0.92 }), d }],
      ),
      clear ? cord(frames, bridge, 1.3) : seam(bridge),
      ...both([
        [CX + arms, 39.6],
        [CX + 17.6, 38.6],
      ]).map((points) => cord(frames, points, 1.2)),
    ];
  };
}
const BRIDGE: Pt[] = [
  [CX - 3.2, 39.5],
  [CX, 38.6],
  [CX + 3.2, 39.5],
];
const right = (points: readonly Pt[]): Pt[] =>
  points.map(([dx, y]) => [CX + dx, y] as const);

/** A glove from the fingertips up to a point on the arm. */
function glove(from: number, ease: number, fingers = true): Pt[] {
  const ribs: Rib[] = [];
  for (let t = from; t < 1.9; t += 0.25) {
    const [x, y, half] = arm(t);
    ribs.push([x, y, half + ease]);
  }
  ribs.push([174.4, 262, 4.2 + ease], [175.5, 274, 5.2 + ease * 0.6]);
  if (fingers) ribs.push([175.5, 288, 4 + ease * 0.5], [174.5, 299, 2]);
  else ribs.push([175.5, 281, 4.7 + ease * 0.5]);
  return tube(ribs);
}
/** A line across the arm, for a cuff or the end of a glove. */
const roundArm = (t: number, ease: number): Pt[] => {
  const [x, y, half] = arm(t);
  return [
    [x - half - ease, y - 0.6],
    [x + half + ease, y + 0.8],
  ];
};

/** Hanging ribs, for a knitted edge. */
const ribs = (fromX: number, toX: number, y: number): Shape[] => {
  const lines: Pt[][] = [];
  for (let x = fromX + 3; x < toX - 2; x += 4.5)
    lines.push([
      [x, y - 6],
      [x, y - 0.5],
    ]);
  return seams(...lines);
};

const COVERING_NOUNS: Record<CoveringStyle, string> = {
  "pom-beanie": "pom-pom beanie",
  trapper: "trapper hat",
  earmuffs: "earmuffs",
  beret: "beret",
  cap: "baseball cap",
  "wide-brim": "wide-brim hat",
  headscarf: "headscarf",
  hijab: "hijab",
};
const covering = (style: CoveringStyle): Extra => {
  const { label, match, front, lines } = HEAD_COVERINGS[style];
  return {
    label,
    noun: COVERING_NOUNS[style],
    place: "head",
    turn: "head",
    match,
    draw: (look) => traced(front, look, lines),
  };
};

/** Outlines that are already written as paths, painted like a piece. */
export const traced = (
  outlines: readonly string[],
  look: Paint,
  lines: readonly string[] = [],
): Shape[] => [
  ...outlines.map((d) => ({ ...paint([[0, 0]], look), d })),
  ...lines.map((d): Shape => ({ d, line: "detail" })),
];

const defined = <K extends string>(extras: Record<K, Extra>) => extras;

export const EXTRAS = defined({
  // -- Head -----------------------------------------------------------------
  "ski-helmet": {
    label: "Ski helmet",
    noun: "ski helmet",
    place: "head",
    turn: "head",
    match: /helmet/,
    draw: (look) => [
      ...pair(DARK, [
        ...corner(CX + 16, 38),
        ...corner(CX + 22.4, 38),
        [CX + 21.5, 53],
        [CX + 16.6, 58],
        [CX + 14.8, 50],
      ]),
      ...own(
        look,
        sym([
          [0, 1.5],
          [13.5, 4.5],
          [22.5, 17],
          ...corner(24, 41),
          ...corner(17.6, 41),
          [15.5, 31],
          [0, 28.5],
        ]),
      ),
      ...seams(
        [
          [CX - 23.4, 27],
          [CX, 21],
          [CX + 23.4, 27],
        ],
        ...both([
          [CX + 5, 7],
          [CX + 7.5, 15],
        ]),
        ...both([
          [CX + 11.5, 8.5],
          [CX + 14.5, 16.5],
        ]),
      ),
    ],
  },
  balaclava: {
    label: "Balaclava",
    noun: "balaclava",
    place: "head",
    turn: "head",
    match: /balaclava|ski mask/,
    draw: (look) => [
      {
        ...paint([[0, 0]], look),
        // The window for the eyes runs the other way round, so it is a hole.
        d:
          path(
            sym([
              [0, 10],
              [13, 12.5],
              [20, 27],
              [19.5, 45],
              [15, 61],
              [12.5, 73],
              ...corner(18.5, 90),
              [0, 95],
            ]),
          ) +
          path(
            sym([
              [0, 35.6],
              [9, 35],
              [14, 38.4],
              [14, 45],
              [9, 48.6],
              [0, 48],
            ]).reverse(),
          ),
      },
      ...seams([
        [CX - 13, 73],
        [CX, 77],
        [CX + 13, 73],
      ]),
    ],
  },
  "swim-cap": {
    label: "Swim cap",
    noun: "swim cap",
    place: "head",
    turn: "head",
    match: /(swim|swimming|bathing|shower) ?cap/,
    draw: (look) => [
      ...own(
        look,
        sym([
          [0, 10],
          [13, 12],
          [19.6, 26],
          ...corner(19.4, 43),
          [14, 32.5],
          [0, 28],
        ]),
      ),
      ...seams([
        [CX - 9, 12.5],
        [CX - 14.5, 24],
      ]),
    ],
  },
  "fur-hat": {
    label: "Fur hat",
    noun: "fur hat",
    place: "head",
    turn: "head",
    match: /(fur|furry|shearling|cossack|russian) hat|papakha/,
    draw: (look) =>
      own(
        { ...look, material: look.material ?? "fur" },
        sym([
          [0, 1],
          [14, 2],
          [24, 11],
          [26, 25],
          ...corner(22.5, 36.5),
          [0, 32.5],
        ]),
      ),
  },
  "cowboy-hat": {
    label: "Cowboy hat",
    noun: "cowboy hat",
    place: "head",
    turn: "head",
    match: /(cowboy|cowgirl|western|ranch(er)?) hat|stetson/,
    draw: (look) => [
      ...own(
        look,
        sym([
          [0, 27],
          [18, 27],
          [35, 17],
          [41, 19],
          [32, 32],
          [15, 38],
          [0, 39],
        ]),
        sym([
          [0, 4.5],
          [6, 0.5],
          [13.5, 2],
          [17.5, 15],
          ...corner(18.5, 30.5),
          [0, 34],
        ]),
      ),
      ...seams(
        [
          [CX - 18.2, 25],
          [CX, 28.6],
          [CX + 18.2, 25],
        ],
        [
          [CX, 5],
          [CX, 15],
        ],
      ),
    ],
  },
  "bucket-hat": {
    label: "Bucket hat",
    noun: "bucket hat",
    place: "head",
    turn: "head",
    match: /bucket/,
    draw: (look) => [
      ...own(
        look,
        sym([
          [0, 21.5],
          ...corner(18, 21),
          ...corner(28.5, 36),
          [14, 38.5],
          [0, 38.6],
        ]),
        sym([[0, 5.5], ...corner(13.5, 6.5), ...corner(18.6, 24.5), [0, 27]]),
      ),
      ...seams([
        [CX - 24, 31],
        [CX, 33.4],
        [CX + 24, 31],
      ]),
    ],
  },
  tiara: {
    label: "Tiara",
    noun: "tiara",
    place: "hair",
    turn: "last",
    match: /tiara|diadem/,
    draw: (look) => [
      ...own(
        look,
        sym([
          ...corner(0, 0.5),
          ...corner(3.4, 10.5),
          ...corner(7, 4.5),
          ...corner(9.6, 13),
          ...corner(13, 10),
          ...corner(15.6, 21.5),
          [8, 18.5],
          [0, 17.5],
        ]),
      ),
      bead(CX, 9.5, 1.9, "#d9ecf5"),
      ...[-7, 7].map((dx) => bead(CX + dx, 11.6, 1.3, "#d9ecf5")),
      ...[-12.4, 12.4].map((dx) => bead(CX + dx, 15.6, 1.1, "#d9ecf5")),
    ],
  },
  crown: {
    label: "Crown",
    noun: "crown",
    place: "hair",
    turn: "last",
    match: /crown/,
    draw: (look) => [
      ...own(
        look,
        sym([
          ...corner(0, -8),
          ...corner(5.2, 5),
          ...corner(10.6, -6),
          ...corner(14.2, 6.5),
          ...corner(20, -3.5),
          ...corner(18, 20),
          [0, 23.5],
        ]),
      ),
      ...seams([
        [CX - 18.2, 14.5],
        [CX, 17.6],
        [CX + 18.2, 14.5],
      ]),
      bead(CX, 11.5, 2, "#bf2b2b"),
      ...[-10, 10].map((dx) => bead(CX + dx, 10.6, 1.6, "#2e55b1")),
    ],
  },
  ...({
    "pom-beanie": covering("pom-beanie"),
    trapper: covering("trapper"),
    earmuffs: covering("earmuffs"),
    beret: covering("beret"),
    "wide-brim": covering("wide-brim"),
    headscarf: covering("headscarf"),
    hijab: covering("hijab"),
    cap: covering("cap"),
  } satisfies Record<CoveringStyle, Extra>),
  beanie: {
    label: "Beanie",
    noun: "beanie",
    place: "head",
    turn: "head",
    match: /beanie|toque|knit hat|(ski|winter|wool|warm) hat/,
    draw: (look) => [
      ...own(
        look,
        sym([[0, 8], [12.5, 11], [19.5, 24], ...corner(21, 40), [0, 36]]),
      ),
      ...seams([
        [CX - 20.5, 31],
        [CX, 27.5],
        [CX + 20.5, 31],
      ]),
      ...ribs(CX - 20, CX + 20, 38),
    ],
  },

  // -- Hair -----------------------------------------------------------------
  "bow-tie": {
    label: "Bow tie",
    noun: "bow tie",
    place: "tie",
    turn: "shirt",
    match: /bow[- ]?tie/,
    draw: (look) => bow(look, CX, 91.5, 11),
  },
  "hair-bow": {
    label: "Hair bow",
    noun: "hair bow",
    place: "hair",
    turn: "last",
    match: /\bbows?\b|hair ribbon/,
    draw: (look) => bow(look, CX, 9, 16, 21),
  },
  fascinator: {
    label: "Fascinator",
    noun: "fascinator",
    place: "hair",
    turn: "last",
    match: /fascinator/,
    draw: (look) => [
      // Two feathers, and the little disc they are pinned to.
      ...own(
        look,
        [
          ...corner(CX + 10, 11),
          [CX + 17, -6],
          [CX + 30, -11],
          ...corner(CX + 38, -6),
          [CX + 27, 0],
          ...corner(CX + 15, 13),
        ],
        [
          ...corner(CX + 13, 12),
          [CX + 26, 3],
          [CX + 38, 6],
          ...corner(CX + 43, 14),
          [CX + 31, 12],
          ...corner(CX + 16, 17),
        ],
      ),
      ...seams(
        [
          [CX + 12, 11],
          [CX + 21, -2],
          [CX + 36, -6],
        ],
        [
          [CX + 14, 14],
          [CX + 27, 8],
          [CX + 41, 13],
        ],
      ),
      ...own(look, [
        [CX + 2, 12],
        [CX + 9, 6.5],
        [CX + 19, 10],
        [CX + 23, 18],
        [CX + 17, 22],
        [CX + 6, 18.5],
      ]),
    ],
  },
  "hair-clip": {
    label: "Clip",
    noun: "hair clip",
    place: "hair",
    turn: "last",
    match: /hair ?(clip|pin|slide)|barrette|claw|bobby pin/,
    draw: (look) => [
      ...own(look, [
        [CX + 8.4, 17.2],
        [CX + 11, 15.6],
        [CX + 19.8, 28],
        [CX + 17.4, 30.2],
      ]),
      ...[0.25, 0.5, 0.75].map((t) =>
        bead(CX + 9.6 + 9 * t, 16.4 + 12.6 * t, 1, PEARL),
      ),
    ],
  },
  scrunchie: {
    label: "Scrunchie",
    noun: "scrunchie",
    place: "hair",
    turn: "last",
    match: /scrunch|hair ?ties?|hair elastic/,
    draw: (look) => [
      ...own(
        look,
        sym([
          [0, 6],
          [5, 4.6],
          [9.6, 7],
          [14, 6.6],
          [15.4, 11.4],
          [13, 16],
          [8.4, 15],
          [4.4, 17.4],
          [0, 16],
        ]),
      ),
      ...seams(
        ...both([
          [CX + 5, 7.6],
          [CX + 5.6, 14],
        ]),
        ...both([
          [CX + 10, 8.4],
          [CX + 10.4, 13.6],
        ]),
      ),
    ],
  },
  headband: {
    label: "Headband",
    noun: "headband",
    place: "hair",
    turn: "last",
    match: /headband|hair ?band|ear warmer|headwrap/,
    draw: (look) =>
      own(
        look,
        sym([
          [0, 13.6],
          [10.5, 16],
          [17.4, 25],
          ...corner(20.6, 38),
          ...corner(18, 39.6),
          [13.4, 28],
          [0, 21.4],
        ]),
      ),
  },
  hat: {
    label: "Small brim",
    noun: "hat",
    place: "head",
    turn: "head",
    match: /hat\b|fedora|panama|boater|visor/,
    draw: (look) => [
      ...own(
        look,
        sym([
          [0, 24.5],
          [22, 25.5],
          [37, 30],
          [22, 35.5],
          [0, 37],
        ]),
        sym([[0, 6], [12.5, 7.5], [17.5, 17], ...corner(18.5, 30), [0, 32.5]]),
      ),
      ...seams([
        [CX - 18, 25],
        [CX, 27.5],
        [CX + 18, 25],
      ]),
    ],
  },

  // -- Eyes -----------------------------------------------------------------
  "ski-goggles": {
    label: "Ski goggles",
    noun: "ski goggles",
    place: "eyes",
    turn: "last",
    match: /(ski|snow|snowboard(ing)?) goggles|(?<!swim(ming)? ?)goggles/,
    draw: (look) => [
      ...pair(
        DARK,
        right([
          ...corner(15, 37.4),
          ...corner(21.6, 34.4),
          ...corner(21.8, 42.6),
          ...corner(15.6, 46),
        ]),
      ),
      ...own(
        look,
        sym([
          [0, 32.6],
          [11, 32.4],
          [17.6, 36],
          [18, 44],
          [12.6, 51],
          [5.4, 51.4],
          [0, 47.6],
        ]),
      ),
      {
        d: path(
          sym([
            [0, 35.4],
            [10.4, 35.2],
            [15, 38],
            [15.2, 43.4],
            [11.4, 48.2],
            [6, 48.4],
            [0, 44.8],
          ]),
        ),
        fill: "#7fb0c9",
        material: "leather",
        line: "detail",
      },
    ],
  },
  "swim-goggles": {
    label: "Swim goggles",
    noun: "swim goggles",
    place: "eyes",
    turn: "last",
    match: /goggles/,
    draw: (look) => [
      ...both([
        [CX + 14.5, 41],
        [CX + 20, 38.4],
      ]).map((points) => cord("#3a322d", points, 2.2)),
      seam(BRIDGE),
      ...pair(
        look.colorKnown ? look : { color: "#7fb4cf", colorKnown: true },
        right([
          [2.6, 41.4],
          [6, 38],
          [13, 38],
          [15.6, 41.6],
          [12.6, 46],
          [5.6, 46],
        ]),
      ),
    ],
  },
  aviators: {
    label: "Aviators",
    noun: "aviators",
    place: "eyes",
    turn: "face",
    match: /aviator/,
    draw: (look, clear) => [
      ...glasses(
        right([
          [2.4, 38.6],
          [8, 37.4],
          [14.6, 38],
          [15.8, 42],
          [13, 49],
          [8, 50.8],
          [3.6, 46.6],
        ]),
        [
          [CX - 3, 41.4],
          [CX, 40.4],
          [CX + 3, 41.4],
        ],
      )(look, clear),
      cord(
        clear ? look.color : GOLD,
        [
          [CX - 5, 37.6],
          [CX, 37],
          [CX + 5, 37.6],
        ],
        1.1,
      ),
    ],
  },
  "cat-eye": {
    label: "Cat-eye",
    noun: "cat-eye sunglasses",
    place: "eyes",
    turn: "face",
    match: /cat[- ]?eye/,
    draw: glasses(
      right([
        [2.8, 40],
        [8.6, 37.6],
        ...corner(18.6, 33.6),
        [15.4, 43],
        [10.6, 47.2],
        [4.6, 46],
      ]),
      BRIDGE,
      17,
    ),
  },
  "round-glasses": {
    label: "Round",
    noun: "round sunglasses",
    place: "eyes",
    turn: "face",
    match: /round (sun)?glasses|john lennon/,
    draw: glasses(circle(CX + 9, 42.6, 6.2), BRIDGE),
  },
  "big-glasses": {
    label: "Oversized",
    noun: "oversized sunglasses",
    place: "eyes",
    turn: "face",
    match:
      /(over-?sized?|big|large) (sun)?glasses|(over-?sized?|big|large).*(shades|sunglasses)/,
    draw: glasses(
      right([
        [2, 38],
        [9, 34.6],
        [17.6, 36.4],
        [18.4, 44],
        [13.4, 51.4],
        [6, 50.8],
        [2, 45],
      ]),
      BRIDGE,
      18,
    ),
  },
  "sport-glasses": {
    label: "Sport",
    noun: "sport sunglasses",
    place: "eyes",
    turn: "face",
    match:
      /(sports?|running|cycling|wrap[- ]?around|shield|ski) (sun)?(glasses|shades)/,
    draw: (look) => [
      {
        ...paint(
          sym([
            [0, 38.4],
            [10, 36.4],
            ...corner(18.8, 36.6),
            [16.6, 44],
            [9, 48.4],
            [3, 46.6],
            [0, 43.6],
          ]),
          look,
          { opacity: 0.92 },
        ),
        material: "leather",
      },
    ],
  },
  sunglasses: {
    label: "Classic",
    noun: "sunglasses",
    place: "eyes",
    turn: "face",
    match: /glasses|shades|spectacles|readers|wayfarer/,
    draw: glasses(
      right([
        [3.2, 38.5],
        [14, 38],
        [15.2, 41.5],
        [13, 46.5],
        [5.2, 46.5],
        [3, 42.5],
      ]),
      BRIDGE,
    ),
  },

  // -- Neck -----------------------------------------------------------------
  gaiter: {
    label: "Neck gaiter",
    noun: "neck gaiter",
    place: "scarf",
    turn: "over",
    match: /gaiter|neck warmer|snood|\bbuff\b|infinity/,
    draw: (look) => [
      ...own(
        look,
        sym([
          [0, 65.5],
          ...corner(11, 62.5),
          [13.5, 76],
          [18, 86],
          ...corner(17.5, 93),
          [0, 98.5],
        ]),
      ),
      ...seams(
        [
          [CX - 12.6, 73],
          [CX, 78.6],
          [CX + 12.6, 73],
        ],
        [
          [CX - 15.6, 82],
          [CX, 88.6],
          [CX + 15.6, 82],
        ],
      ),
    ],
  },
  neckerchief: {
    label: "Neck scarf",
    noun: "neck scarf",
    place: "scarf",
    turn: "over",
    match:
      /neckerchief|bandana|(neck|silk|satin) scar(f|ves)|kerchief|ascot|cravat/,
    draw: (look) => [
      ...own(
        look,
        [
          ...corner(CX + 1, 90),
          ...corner(CX + 13, 109),
          ...corner(CX + 4.6, 111),
        ],
        [
          ...corner(CX - 1, 90),
          ...corner(CX - 9.6, 106),
          ...corner(CX - 1.6, 109.6),
        ],
        sym([[0, 81.5], ...corner(8.4, 77.5), ...corner(11.4, 85), [0, 92.4]]),
      ),
      ...own(look, [
        [CX - 3, 86.4],
        [CX + 3, 86.4],
        [CX + 3.4, 93],
        [CX - 3.4, 93],
      ]),
    ],
  },
  scarf: {
    label: "Scarf",
    noun: "scarf",
    place: "scarf",
    turn: "over",
    match: /scarf|scarves/,
    draw: (look) => [
      ...own(
        look,
        [
          ...corner(CX + 2, 90),
          ...corner(CX + 15, 89),
          ...corner(CX + 18, 152),
          ...corner(CX + 6, 154),
        ],
        sym([
          [0, 69.5],
          [11, 70.5],
          [17, 80],
          [14.5, 93],
          [0, 97],
        ]),
      ),
      ...seams(
        [
          [CX - 13, 80],
          [CX + 1, 86],
          [CX + 14, 79],
        ],
        ...[8, 11.5, 15].map((dx): Pt[] => [
          [CX + dx, 153],
          [CX + dx + 0.5, 160],
        ]),
      ),
    ],
  },
  choker: {
    label: "Choker",
    noun: "choker",
    place: "neck",
    turn: "over",
    match: /choker|collar necklace/,
    draw: (look) => [
      ...own(
        look,
        sym([[0, 77], ...corner(6.9, 75.4), ...corner(7, 79.4), [0, 81.2]]),
      ),
      bead(CX, 83, 1.7, GOLD),
    ],
  },
  pearls: {
    label: "Pearls",
    noun: "pearl necklace",
    place: "neck",
    turn: "over",
    match: /pearls?(?!.*(earring|stud|hoop|bracelet|drop))/,
    draw: (look) => {
      const line: Pt[] = [];
      for (let i = 0; i <= 10; i++) {
        const dx = -10 + i * 2;
        line.push([CX + dx, 96 - (dx * dx) / 9.4]);
      }
      const color = look.colorKnown ? look.color : PEARL;
      return line.map(([x, y]) => bead(x, y, 1.35, color));
    },
  },
  necklace: {
    label: "Necklace",
    noun: "necklace",
    place: "neck",
    turn: "over",
    match: /necklace|pendant|\bchains?\b|locket|lariat/,
    draw: (look) => [
      cord(
        look.color,
        [
          [CX - 9.5, 85],
          [CX - 5.5, 99],
          [CX, 104],
          [CX + 5.5, 99],
          [CX + 9.5, 85],
        ],
        1.1,
      ),
      bead(CX, 106, 1.9, look.color),
    ],
  },

  // -- Ears -----------------------------------------------------------------
  hoops: {
    label: "Hoops",
    noun: "hoops",
    place: "ears",
    turn: "face",
    match: /hoop/,
    draw: (look) =>
      [-18.5, 18.5].map((dx) => ({
        d: circle(CX + dx, 56.5, 4.2),
        stroke: look.color,
        strokeWidth: 1.3,
        line: "none" as const,
      })),
  },
  studs: {
    label: "Studs",
    noun: "studs",
    place: "ears",
    turn: "face",
    match: /\bstuds?\b|ear cuff/,
    draw: (look) =>
      [-17.2, 17.2].map((dx) => bead(CX + dx, 52, 1.8, look.color)),
  },
  earrings: {
    label: "Drops",
    noun: "drop earrings",
    place: "ears",
    turn: "face",
    match: /earring|chandelier|\bdrops\b/,
    draw: (look) => [
      ...[-17.6, 17.6].map((dx) => bead(CX + dx, 51, 1.2, look.color)),
      ...pair(look, [
        [CX + 17.8, 53],
        [CX + 20.2, 60],
        [CX + 17.8, 64],
        [CX + 15.4, 60],
      ]),
    ],
  },

  // -- Chest and waist ------------------------------------------------------
  tie: {
    label: "Necktie",
    noun: "necktie",
    place: "tie",
    turn: "shirt",
    match: /(?<!hair )\b(neck)?ties?\b(?![- ]?(neck|front|dye|waist))/,
    draw: (look) => [
      ...own(
        look,
        [
          ...corner(CX - 2.4, 95),
          ...corner(CX + 2.4, 95),
          [CX + 5, 138],
          ...corner(CX + 5.4, 160),
          ...corner(CX, 169),
          ...corner(CX - 5.4, 160),
          [CX - 5, 138],
        ],
        [
          ...corner(CX - 4, 87.5),
          ...corner(CX + 4, 87.5),
          ...corner(CX + 2.6, 96.5),
          ...corner(CX - 2.6, 96.5),
        ],
      ),
    ],
  },
  "skinny-tie": {
    label: "Skinny tie",
    noun: "skinny tie",
    place: "tie",
    turn: "shirt",
    match: /(skinny|slim|narrow) (neck)?tie/,
    draw: (look) => [
      ...own(
        look,
        [
          ...corner(CX - 1.6, 95),
          ...corner(CX + 1.6, 95),
          ...corner(CX + 2.8, 160),
          ...corner(CX, 166),
          ...corner(CX - 2.8, 160),
        ],
        [
          ...corner(CX - 3, 88),
          ...corner(CX + 3, 88),
          ...corner(CX + 1.8, 96),
          ...corner(CX - 1.8, 96),
        ],
      ),
    ],
  },
  suspenders: {
    label: "Suspenders",
    noun: "suspenders",
    place: "braces",
    turn: "shirt",
    match: /suspenders|\bbraces\b/,
    draw: (look) => [
      ...pair(
        look,
        tube([
          [CX + 17, 88, 2],
          [CX + 17.5, 128, 2],
          [CX + 14, 174, 2],
        ]),
      ),
      ...both([
        ...corner(CX + 11.6, 168),
        ...corner(CX + 16.4, 168),
        ...corner(CX + 16.4, 174),
        ...corner(CX + 11.6, 174),
      ]).map((points) => paint(points, plain("#c5c7ca"))),
    ],
  },
  brooch: {
    label: "Brooch",
    noun: "brooch",
    place: "chest",
    turn: "over",
    match: /brooch|\bpins?\b|corsage/,
    draw: (look) => [
      ...[0, 1, 2, 3, 4].map((i) => {
        const turn = (i / 5) * Math.PI * 2;
        const [x, y] = [
          CX + 20 + Math.sin(turn) * 3.2,
          113 - Math.cos(turn) * 3.2,
        ].map((value) => Math.round(value * 10) / 10);
        return bead(x, y, 2.2, look.color);
      }),
      bead(CX + 20, 113, 1.7, PEARL),
    ],
  },
  "pocket-square": {
    label: "Pocket square",
    noun: "pocket square",
    place: "chest",
    turn: "over",
    match: /pocket square|handkerchief|hankie/,
    draw: (look) =>
      own(look, [
        ...corner(CX + 16, 122),
        ...corner(CX + 17.5, 113.5),
        ...corner(CX + 20.5, 117),
        ...corner(CX + 24, 112.5),
        ...corner(CX + 25.5, 122),
      ]),
  },
  belt: {
    label: "Belt",
    noun: "belt",
    place: "waist",
    turn: "waist",
    match: /belt|sash|cummerbund/,
    draw: (look) => [
      ...own(
        look,
        sym([
          ...corner(0, 172.5),
          ...corner(23.5, 171.5),
          ...corner(24, 179),
          ...corner(0, 180),
        ]),
      ),
      {
        d: path([
          ...corner(CX - 4, 171.5),
          ...corner(CX + 4, 171.5),
          ...corner(CX + 4, 180.5),
          ...corner(CX - 4, 180.5),
        ]),
        fill: GOLD,
        line: "detail",
      },
    ],
  },

  // -- Hands ----------------------------------------------------------------
  watch: {
    label: "Watch",
    noun: "watch",
    place: "watch",
    turn: "hands",
    match: /watch/,
    draw: (look) => [
      ...own(
        look,
        flip([
          ...corner(168.5, 250),
          ...corner(179.5, 250.6),
          ...corner(179.6, 255.6),
          ...corner(168.6, 255),
        ]),
      ),
      { d: circle(2 * CX - 174, 252.8, 3.8), fill: "#f7f3ea" },
    ],
  },
  anklet: {
    label: "Anklet",
    noun: "anklet",
    place: "ankle",
    turn: "skin",
    match: /anklet|ankle (bracelet|chain)/,
    draw: (look) => {
      const [x, , half] = legRib(470, 0.6);
      return [
        cord(
          look.color,
          [
            [x - half, 468],
            [x, 471.6],
            [x + half, 468.6],
          ],
          1.3,
        ),
        bead(x + 1.6, 473.4, 1.5, look.color),
      ];
    },
  },
  bracelet: {
    label: "Bracelet",
    noun: "bracelet",
    place: "wrist",
    turn: "hands",
    match: /bracelet|bangle|cuff(?!link)/,
    draw: (look) =>
      own(look, [
        ...corner(168.5, 252),
        ...corner(179.5, 252.6),
        ...corner(179.6, 257.6),
        ...corner(168.6, 257),
      ]),
  },
  cufflinks: {
    label: "Cufflinks",
    noun: "cufflinks",
    place: "wrist",
    turn: "hands",
    match: /cuff ?links?/,
    draw: (look) =>
      [CX - 58.6, CX + 58.6].map((x) => bead(x, 256.4, 1.9, look.color)),
  },
  "opera-gloves": {
    label: "Opera gloves",
    noun: "opera gloves",
    place: "hands",
    turn: "skin",
    match: /(opera|evening|elbow|long|satin|silk).*gloves?/,
    draw: (look) => [
      ...pair(look, glove(0.72, 0.7)),
      ...pairSeams(roundArm(0.8, 0.7)),
      ...pairSeams(roundArm(1.14, 0.4)),
    ],
  },
  "fingerless-gloves": {
    label: "Fingerless",
    noun: "fingerless gloves",
    place: "hands",
    turn: "hands",
    match: /fingerless|arm ?warmers?|wrist ?warmers?/,
    draw: (look) => [
      ...pair(look, glove(1.5, 1.3, false)),
      ...pairSeams(roundArm(1.62, 1.3)),
    ],
  },
  "ski-gloves": {
    label: "Ski gloves",
    noun: "ski gloves",
    place: "hands",
    turn: "hands",
    match: /(ski|snow|snowboard|waterproof|insulated|heated|puffer).*gloves?/,
    draw: (look) => [
      ...pair(
        look,
        tube([
          [174, 246, 8.2],
          [174.6, 260, 6.4],
          [175.6, 272, 7.4],
          [175.6, 288, 6.4],
          [174.6, 301, 3],
        ]),
      ),
      ...both([
        ...corner(166, 254),
        ...corner(182, 255),
        ...corner(182, 260),
        ...corner(167.6, 259),
      ]).map((points) => paint(points, DARK)),
      ...pairSeams([
        [172.6, 281],
        [172.4, 295],
      ]),
      ...pairSeams([
        [177.6, 281],
        [177, 295],
      ]),
    ],
  },
  mittens: {
    label: "Mittens",
    noun: "mittens",
    place: "hands",
    turn: "hands",
    match: /mitten/,
    draw: (look) => [
      ...pair(
        look,
        tube([
          [174, 248, 5.8],
          [175.5, 268, 7.2],
          [175.5, 286, 6.6],
          [174.8, 299, 3.6],
        ]),
      ),
      ...pairSeams([
        [168.4, 259],
        [180.4, 259.8],
      ]),
    ],
  },
  gloves: {
    label: "Gloves",
    noun: "gloves",
    place: "hands",
    turn: "hands",
    match: /glove/,
    draw: (look) => [
      ...pair(
        look,
        tube([
          [174, 250, 5.6],
          [175.5, 272, 6.2],
          [175.5, 288, 5],
          [174.5, 299, 2.4],
        ]),
      ),
      ...pairSeams([
        [174.6, 283],
        [174, 295],
      ]),
    ],
  },
  ring: {
    label: "Ring",
    noun: "ring",
    place: "finger",
    turn: "hands",
    match: /\brings?\b/,
    draw: (look) => [
      cord(
        look.color,
        [
          [172.4, 284],
          [175.6, 285.2],
          [178.8, 284.2],
        ],
        1.6,
      ),
      bead(175.6, 283.4, 1.7, "#d9ecf5"),
    ],
  },

  // -- Legs -----------------------------------------------------------------
  "leg-warmers": {
    label: "Leg warmers",
    noun: "leg warmers",
    place: "shins",
    turn: "shins",
    match: /leg ?warmers?|(leg|snow|ankle|hiking|boot|shoe) gaiters?|^gaiters$/,
    draw: (look) => [
      ...pair(
        look,
        tube([
          legRib(392, 3),
          legRib(414, 4.4),
          legRib(440, 5.6),
          legRib(462, 7),
          legRib(478, 6.4),
        ]),
      ),
      ...[402, 430, 448, 466].flatMap((y) => {
        const [x, , half] = legRib(
          y,
          at(
            [
              [392, 3],
              [478, 6],
            ],
            y,
          ),
        );
        return pairSeams([
          [x - half, y],
          [x, y + 3],
          [x + half, y - 0.6],
        ]);
      }),
    ],
  },
});

export type AccessoryStyle = keyof typeof EXTRAS;
export const EXTRA_STYLES = Object.keys(EXTRAS) as AccessoryStyle[];

// A more particular word further down the list still wins over a general one
// above it, so these are looked at first.
const FIRST: AccessoryStyle[] = [
  "skinny-tie",
  "cufflinks",
  "watch",
  "headband",
  "tiara",
  "leg-warmers",
];
const IN_ORDER = [
  ...FIRST,
  ...EXTRA_STYLES.filter((style) => !FIRST.includes(style)),
];

/** Which accessory a name, in lower case, asks for. */
export const extraFor = (text: string): AccessoryStyle | undefined =>
  IN_ORDER.find((style) => EXTRAS[style].match.test(text));

/** Clear glass: glasses to see with, not against the sun. */
export const isClear = (text: string) =>
  /glasses|spectacles|readers|aviators|frames/.test(text) &&
  /reading|readers|eye ?glasses|spectacles|clear|prescription|blue[- ]light|(?<!sun)glasses/.test(
    text,
  ) &&
  !/sunglasses|sun glasses/.test(text);

/** Whatever has hair tucked away under it. */
export const HIDES_HAIR: ReadonlySet<string> = new Set([
  "hijab",
  "balaclava",
  "swim-cap",
]);
/** What sits on the crown of the head, so that hair worn high comes down. */
export const ON_THE_CROWN: ReadonlySet<string> = new Set([
  "beanie",
  "hat",
  "pom-beanie",
  "trapper",
  "beret",
  "headscarf",
  "wide-brim",
  "cap",
  "fur-hat",
  "bucket-hat",
  "cowboy-hat",
  "ski-helmet",
  "crown",
  "tiara",
]);

/** The other pieces for the same place: what one can be changed into. */
export const alikeOf = (style: AccessoryStyle): AccessoryStyle[] => {
  const groups: Place[][] = [
    ["neck"],
    ["scarf"],
    ["wrist", "watch"],
    ["hands"],
  ];
  const { place } = EXTRAS[style];
  const group = groups.find((places) => places.includes(place)) ?? [place];
  return EXTRA_STYLES.filter((each) => group.includes(EXTRAS[each].place));
};
