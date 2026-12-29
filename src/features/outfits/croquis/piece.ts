/**
 * One piece drawn on its own, off the figure: the small picture beside a
 * packing row, on a tray tile, or as a choice in the "change it" sheet.
 * It is the same drawing the figure wears, cropped to the piece.
 */

import {
  drawFigure,
  halvesOf,
  type Look,
  type Shape,
  UNDER_ONLY,
} from "./croquis";
import { painted, shoeSide } from "./shoe-side";
import { stillOf } from "./stills";

export type PieceDrawing = {
  shapes: Shape[];
  /** The box that just holds the piece, for an SVG `viewBox`. */
  viewBox: string;
};

/** Shown close up when choosing a neckline. */
export const NECK_VIEW_BOX = "74 62 92 74";

// A backpack worn on the back shows only its straps, so alone it is drawn whole.
const BACKPACK: { d: string; line?: Shape["line"] }[] = [
  { d: "M110 96C112 82 128 82 130 96" },
  {
    d: "M96 112C96 96 104 92 120 92C136 92 144 96 144 112L146 172C146 182 140 186 132 186L108 186C100 186 94 182 94 172Z",
  },
  {
    d: "M103 146L137 146L137 170C137 176 134 178 130 178L110 178C106 178 103 176 103 170Z",
  },
  { d: "M100 118C112 124 128 124 140 118", line: "detail" },
];

type Point = [x: number, y: number];

/** Points along one curve, from its start to its end. */
const along = (from: Point, [a, b, to]: Point[]): Point[] =>
  [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1].map((t) => {
    const u = 1 - t;
    const at = (axis: 0 | 1) =>
      u ** 3 * from[axis] +
      3 * u * u * t * a[axis] +
      3 * u * t * t * b[axis] +
      t ** 3 * to[axis];
    return [at(0), at(1)];
  });

function box(shapes: readonly Shape[], pad: number): string {
  let [left, top, right, bottom] = [
    Number.POSITIVE_INFINITY,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ];
  const take = (x: number, y: number) => {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  };
  for (const { d } of shapes) {
    // A circle is written from its left edge, with its radius after the "a".
    const circled = /^M([-\d.]+) ([-\d.]+)a([\d.]+)/.exec(d);
    if (circled) {
      const [x, y, r] = circled.slice(1, 4).map(Number);
      take(x, y - r);
      take(x + 2 * r, y + r);
      continue;
    }
    let from: Point = [0, 0];
    for (const [, command, rest] of d.matchAll(/([MLC])([^MLCZ]*)/g)) {
      const points = [...rest.matchAll(/([-\d.]+) ([-\d.]+)/g)].map(
        ([, x, y]): Point => [Number(x), Number(y)],
      );
      // A curve stays well inside the points it bends towards, so the box
      // follows the line itself.
      const drawn =
        command === "C"
          ? points.flatMap((_, at) =>
              at % 3 === 0
                ? along(at ? points[at - 1] : from, points.slice(at, at + 3))
                : [],
            )
          : points;
      for (const [x, y] of drawn) take(x, y);
      from = points.at(-1) ?? from;
    }
  }
  if (!Number.isFinite(left)) return "0 0 240 560";
  const round = (value: number) => Math.round(value * 10) / 10;
  return [
    round(left - pad),
    round(top - pad),
    round(right - left + 2 * pad),
    round(bottom - top + 2 * pad),
  ].join(" ");
}

/** Draws one piece alone, with the box that holds it. */
export function drawPiece(look: Look, pad = 4): PieceDrawing {
  if (look.draw === "bag" && look.style === "backpack") {
    const shapes = BACKPACK.map(
      ({ d, line }): Shape =>
        line
          ? { d, line }
          : d.endsWith("Z")
            ? {
                d,
                fill: look.color,
                print: look.print,
                material: look.material,
                sketch: !look.colorKnown,
              }
            : { d },
    );
    return { shapes, viewBox: box(shapes, pad) };
  }
  const shapes = drawFigure([look], {
    layer: UNDER_ONLY.has(look.draw) ? "under" : "outfit",
  }).filter((shape) => shape.piece === 0);
  return { shapes, viewBox: box(shapes, pad) };
}

/** Shapes moved on the page, every point by the same amount. */
const moved = (shapes: readonly Shape[], dx: number, dy: number): Shape[] =>
  shapes.map((shape) => {
    const circled = /^M([-\d.]+) ([-\d.]+)(a.*)$/.exec(shape.d);
    if (circled) {
      const [x, y] = circled.slice(1, 3).map(Number);
      return { ...shape, d: `M${x + dx} ${y + dy}${circled[3]}` };
    }
    return {
      ...shape,
      d: shape.d.replace(
        /([-\d.]+) ([-\d.]+)/g,
        (_, x: string, y: string) =>
          `${Math.round((Number(x) + dx) * 10) / 10} ${Math.round((Number(y) + dy) * 10) / 10}`,
      ),
    };
  });

/** Something drawn in a 100 by 100 box, put in the middle of its picture. */
function centered(shapes: Shape[], size = 98): PieceDrawing {
  const [left, top, width, height] = box(shapes, 0).split(" ").map(Number);
  // What is drawn to the left or the right of the box stays there.
  const from = size === 98 ? 2 : left + width / 2 - size / 2;
  return {
    shapes,
    viewBox: `${from} ${top + height / 2 - size / 2} ${size} ${size}`,
  };
}

/** Where the legs of trousers meet, and the middle between them. */
const CROTCH_Y = 256;
const MIDDLE_X = 120;

/**
 * Trousers laid out with the legs a little apart. On her they touch, which
 * makes a small picture of a wide pair look like a long skirt.
 */
const legsApart = (shapes: readonly Shape[], by = 0.055): Shape[] =>
  shapes.map((shape) => ({
    ...shape,
    d: shape.d.replace(
      /([-\d.]+) ([-\d.]+)/g,
      (point, x: string, y: string) => {
        const below = Number(y) - CROTCH_Y;
        const side = Math.sign(Number(x) - MIDDLE_X);
        if (below <= 0 || side === 0) return point;
        return `${Math.round((Number(x) + side * below * by) * 10) / 10} ${y}`;
      },
    ),
  }));

const hasLegs = (look: Look) =>
  look.draw === "pants" || look.draw === "jumpsuit";
const SHORTS = new Set(["micro", "short", "mid", "bermuda"]);
/** The shorter the legs, the further apart, or shorts look like a skirt. */
const spread = (look: Look) =>
  hasLegs(look) && "length" in look && SHORTS.has(look.length) ? 0.26 : 0.055;

/**
 * One piece for a small picture. The same drawing as on the figure, except
 * what the figure shows too small or from the wrong side: shoes, bags, gloves
 * and jewellery have a drawing of their own, and the two halves of a set or a
 * bikini are laid next to each other.
 */
export function drawPicture(look: Look): PieceDrawing {
  if (look.draw === "shoes") {
    // A pair, the other one just behind.
    const shoe = shoeSide(look);
    return centered([...moved(shoe, 17, -13), ...shoe], 114);
  }
  const still = stillOf(look);
  if (still) {
    // A net is mostly holes: the leg shows through, not the colour of the net.
    const net = look.draw === "tights" && look.material === "net";
    return centered(
      painted(still, look).map((shape) =>
        net && shape.fill ? { ...shape, fill: "#ead9cd" } : shape,
      ),
    );
  }
  if (hasLegs(look)) {
    const shapes = legsApart(drawPiece(look).shapes, spread(look));
    return { shapes, viewBox: box(shapes, 4) };
  }
  if (look.draw === "set") {
    const [below, top] = halvesOf(look).map((half) =>
      hasLegs(half)
        ? legsApart(drawPiece(half).shapes, spread(half))
        : drawPiece(half).shapes,
    );
    const shapes = [...moved(below, 92, -66), ...top];
    return { shapes, viewBox: box(shapes, 4) };
  }
  if (look.draw === "swim" && look.style === "bikini") {
    const half = (style: "top" | "bottoms") =>
      drawPiece({ ...look, style }).shapes;
    const shapes = [
      ...moved(half("bottoms"), 0, look.rise === "high" ? -30 : -58),
      ...half("top"),
    ];
    return { shapes, viewBox: box(shapes, 4) };
  }
  return drawPiece(look);
}

/**
 * The box a piece fills on the figure, in the figure's own space, for picking
 * it up there. A bag's strap is left out, so it does not cover the top.
 */
export function pieceBox(look: Look): {
  left: number;
  top: number;
  width: number;
  height: number;
  viewBox: string;
} {
  const { shapes } = drawPiece(look);
  const filled = shapes.filter((shape) => shape.fill);
  const viewBox = box(filled.length > 0 ? filled : shapes, 2);
  const [left, top, width, height] = viewBox.split(" ").map(Number);
  return { left, top, width, height, viewBox };
}
