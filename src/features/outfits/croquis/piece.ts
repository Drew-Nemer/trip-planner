/**
 * One piece drawn on its own, off the figure: the small picture beside a
 * packing row, on a tray tile, or as a choice in the "change it" sheet.
 * It is the same drawing the figure wears, cropped to the piece.
 */

import { drawFigure, type Look, type Shape } from "./croquis";
import { SHOE_VIEW_BOX, shoeSide } from "./shoe-side";

export type PieceDrawing = {
  shapes: Shape[];
  /** The box that just holds the piece, for an SVG `viewBox`. */
  viewBox: string;
};

/** Shown close up when choosing a neckline. */
export const NECK_VIEW_BOX = "74 62 92 74";

const UNDER_ONLY = new Set(["bra", "briefs", "shapewear"]);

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
    for (const [, x, y] of d.matchAll(/([-\d.]+) ([-\d.]+)/g))
      take(Number(x), Number(y));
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

/**
 * One piece for a small picture. The same drawing as on the figure, except a
 * shoe, which is shown from the side so it can be told from another.
 */
export function drawPicture(look: Look): PieceDrawing {
  return look.draw === "shoes"
    ? { shapes: shoeSide(look), viewBox: SHOE_VIEW_BOX }
    : drawPiece(look);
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
