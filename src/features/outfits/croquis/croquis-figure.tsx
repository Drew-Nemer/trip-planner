import { useId } from "react";
import {
  drawFigure,
  FACE_VIEW_BOX,
  type FigureOptions,
  type Look,
  type Shape,
  VIEW_BOX,
} from "./croquis";
import { plainFor } from "./dressed";
import { materialFill, printFill, SurfaceDefs } from "./surfaces";

const INK = "#2b2420";
/** The line on black cloth, where ink would not be seen. */
const CHALK = "#a9a099";

const isBlack = (hex: string) => {
  const value = Number.parseInt(hex.slice(1), 16);
  return (
    0.299 * (value >> 16) +
      0.587 * ((value >> 8) & 255) +
      0.114 * (value & 255) <
    52
  );
};

/** Marks what is drawn on black clothes: their lapels, seams and quilting. */
export function onBlack(shapes: Shape[]): Shape[] {
  let cloth: string | undefined;
  return shapes.map((shape) => {
    if (shape.fill) cloth = shape.fill;
    return cloth && isBlack(cloth) ? { ...shape, onBlack: true } : shape;
  });
}

/**
 * The fills every drawing needs: soft shading, pencil hatching for a piece
 * with no colour yet, and the patterns and materials its shapes use.
 */
export function FigureDefs({
  id,
  shapes,
}: {
  id: string;
  shapes: readonly Shape[];
}) {
  return (
    <>
      <linearGradient id={`${id}-volume`}>
        <stop offset="0" stopColor="#fff" stopOpacity=".3" />
        <stop offset=".32" stopColor="#fff" stopOpacity="0" />
        <stop offset=".6" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity=".2" />
      </linearGradient>
      <pattern
        id={`${id}-hatch`}
        width="5"
        height="5"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(38)"
      >
        <line y2="5" stroke={INK} strokeWidth=".7" opacity=".3" />
      </pattern>
      <SurfaceDefs id={id} shapes={shapes} />
    </>
  );
}

/** One path as it is drawn, in React's names for its attributes. */
type Layer = {
  d: string;
  fill: string;
  opacity?: number | string;
  transform?: string;
  stroke?: string;
  strokeWidth?: number;
  strokeLinecap?: "round";
  strokeLinejoin?: "round";
  vectorEffect?: "non-scaling-stroke";
};

/**
 * One shape, back to front: colour wash, print, material, soft shading, then
 * the ink line on top. `crisp` keeps the line the same weight however small
 * the drawing is shown, for a picture of one piece.
 */
function layersOf(shape: Shape, id: string, crisp = false): Layer[] {
  const { d } = shape;
  const line = shape.line ?? "ink";
  const print = printFill(id, shape);
  const material = materialFill(id, shape);
  const vectorEffect = crisp ? "non-scaling-stroke" : undefined;
  // Sheer cloth lets what is behind it show through.
  const wash =
    shape.material === "sheer" ? (shape.opacity ?? 1) * 0.5 : shape.opacity;
  const layers: (Layer | false | undefined)[] = [
    // Nudged off the line, the way marker colour sits in a sketch.
    !!shape.fill && {
      d,
      fill: shape.fill,
      opacity: wash,
      transform: crisp ? undefined : "translate(1 .7)",
    },
    !!shape.fill && shape.sketch && { d, fill: `url(#${id}-hatch)` },
    print !== undefined && { d, fill: print },
    material !== undefined && { d, fill: material },
    !!shape.fill && { d, fill: `url(#${id}-volume)` },
    // A silver chain would vanish in a small picture without its edge.
    crisp &&
      !!shape.stroke && {
        d,
        fill: "none",
        stroke: INK,
        strokeWidth: (shape.strokeWidth ?? 1.5) + 1,
        opacity: ".65",
        strokeLinecap: "round",
      },
    !!shape.stroke && {
      d,
      fill: "none",
      stroke: shape.stroke,
      strokeWidth: shape.strokeWidth ?? 1.5,
      strokeLinecap: "round",
    },
    line !== "none" && {
      d,
      fill: "none",
      stroke: INK,
      strokeWidth: line === "detail" ? 0.75 : 1.2,
      opacity:
        line === "detail" ? (shape.fill ? 0.8 : (shape.opacity ?? 0.7)) : 1,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      vectorEffect,
    },
    line !== "none" &&
      shape.onBlack && {
        d,
        fill: "none",
        stroke: CHALK,
        strokeWidth: line === "detail" ? 0.6 : 0.4,
        opacity: 0.8 * (shape.fill ? 1 : (shape.opacity ?? 1)),
        strokeLinecap: "round",
        strokeLinejoin: "round",
        vectorEffect,
      },
  ];
  return layers.filter((layer) => !!layer);
}

/** One shape, for a picture that is made of a few of them. */
export function Piece({
  shape,
  id,
  crisp = false,
}: {
  shape: Shape;
  id: string;
  crisp?: boolean;
}) {
  return layersOf(shape, id, crisp).map((layer, order) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: The order is all that tells the layers of one shape apart.
    <path key={order} {...layer} />
  ));
}

const quoted = (value: string | number) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");

/** The same path as text: `strokeWidth` is written `stroke-width`. */
const written = (layer: Layer) =>
  `<path${Object.entries(layer)
    .filter(([, value]) => value !== undefined)
    .map(
      ([name, value]) =>
        ` ${name.replace(/[A-Z]/g, (capital) => `-${capital.toLowerCase()}`)}="${quoted(value)}"`,
    )
    .join("")}/>`;

/** Stands where the id of the figure on the page goes. */
const ITS_ID = "@id@";

type Drawing = { shapes: Shape[]; paths: string };

const drawings = new Map<string, Drawing>();
/** Some trips' worth of looks, at about 20 KB each. */
const MOST_DRAWINGS = 200;

/**
 * A figure's shapes, and its paths as text. A figure is some eighty paths that
 * nothing ever reaches into, and a page has twenty figures: as text they cost
 * a fraction of what they do as elements. The same look stands on several
 * pages, and in several places on one, so it is drawn once and kept.
 */
function drawingOf(
  looks: readonly Look[],
  faded: readonly number[],
  options: FigureOptions,
): Drawing {
  const key = JSON.stringify([looks, faded, options]);
  const kept = drawings.get(key);
  if (kept) return kept;

  const shapes = onBlack(drawFigure(looks, options)).map(
    // Her own dark hair keeps its ink.
    (shape) =>
      shape.piece === undefined ? { ...shape, onBlack: undefined } : shape,
  );
  const paths = shapes
    .map((shape) => {
      const layers = layersOf(shape, ITS_ID).map(written).join("");
      return shape.piece !== undefined && faded.includes(shape.piece)
        ? `<g opacity="0.35">${layers}</g>`
        : layers;
    })
    .join("");
  const [oldest] = drawings.keys();
  if (drawings.size >= MOST_DRAWINGS) drawings.delete(oldest);
  drawings.set(key, { shapes, paths });
  return { shapes, paths };
}

/**
 * The fashion-sketch figure wearing the given looks, and plain clothes where
 * they leave a gap. Plain SVG with no client code, so it renders on the server
 * and can be shown at any size.
 */
export function CroquisFigure({
  looks,
  label,
  className,
  crop = "figure",
  faded = [],
  ...options
}: {
  looks: readonly Look[];
  /** What a screen reader says, such as "Saturday dinner outfit". */
  label: string;
  className?: string;
  /** "face" shows the head alone, for a person's avatar. */
  crop?: "figure" | "face";
  /** Places in `looks` drawn faintly: the pieces about to be swapped out. */
  faded?: readonly number[];
} & FigureOptions) {
  const id = useId();
  const plain = crop === "face" ? [] : plainFor(looks);
  const { shapes, paths } = drawingOf([...looks, ...plain], faded, options);
  return (
    <svg
      viewBox={crop === "face" ? FACE_VIEW_BOX : VIEW_BOX}
      role="img"
      aria-label={label}
      className={className}
      // A top knot or a pom-pom stands a little above the figure's own box.
      overflow={crop === "figure" ? "visible" : undefined}
    >
      <defs>
        {/* A slight wobble turns the exact curves into a hand-drawn line. */}
        <filter
          id={`${id}-wobble`}
          filterUnits="userSpaceOnUse"
          x="0"
          y="-20"
          width="240"
          height="580"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".032"
            numOctaves="2"
            seed="4"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="2.4"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
        <FigureDefs id={id} shapes={shapes} />
      </defs>
      <g
        filter={`url(#${id}-wobble)`}
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Our own paths, with every value quoted above.
        dangerouslySetInnerHTML={{ __html: paths.replaceAll(ITS_ID, id) }}
      />
    </svg>
  );
}
