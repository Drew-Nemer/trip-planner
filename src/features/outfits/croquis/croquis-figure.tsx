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

/**
 * One shape: colour wash, print, material, soft shading, then the ink line on
 * top. `crisp` keeps the line the same weight however small the drawing is
 * shown, for a picture of one piece.
 */
export function Piece({
  shape,
  id,
  crisp = false,
}: {
  shape: Shape;
  id: string;
  crisp?: boolean;
}) {
  const line = shape.line ?? "ink";
  const print = printFill(id, shape);
  const material = materialFill(id, shape);
  const steady = crisp ? "non-scaling-stroke" : undefined;
  // Sheer cloth lets what is behind it show through.
  const wash =
    shape.material === "sheer" ? (shape.opacity ?? 1) * 0.5 : shape.opacity;
  return (
    <>
      {shape.fill && (
        <>
          {/* Nudged off the line, the way marker colour sits in a sketch. */}
          <path
            d={shape.d}
            fill={shape.fill}
            opacity={wash}
            transform={crisp ? undefined : "translate(1 .7)"}
          />
          {shape.sketch && <path d={shape.d} fill={`url(#${id}-hatch)`} />}
          {print && <path d={shape.d} fill={print} />}
          {material && <path d={shape.d} fill={material} />}
          <path d={shape.d} fill={`url(#${id}-volume)`} />
        </>
      )}
      {/* A silver chain would vanish in a small picture without its edge. */}
      {crisp && shape.stroke && (
        <path
          d={shape.d}
          fill="none"
          stroke={INK}
          strokeWidth={(shape.strokeWidth ?? 1.5) + 1}
          opacity=".65"
          strokeLinecap="round"
        />
      )}
      {shape.stroke && (
        <path
          d={shape.d}
          fill="none"
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth ?? 1.5}
          strokeLinecap="round"
        />
      )}
      {line !== "none" && (
        <path
          d={shape.d}
          fill="none"
          stroke={INK}
          strokeWidth={line === "detail" ? 0.75 : 1.2}
          opacity={
            line === "detail" ? (shape.fill ? 0.8 : (shape.opacity ?? 0.7)) : 1
          }
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect={steady}
        />
      )}
      {line !== "none" && shape.onBlack && (
        <path
          d={shape.d}
          fill="none"
          stroke={CHALK}
          strokeWidth={line === "detail" ? 0.6 : 0.4}
          opacity={0.8 * (shape.fill ? 1 : (shape.opacity ?? 1))}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect={steady}
        />
      )}
    </>
  );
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
  faded,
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
  const shapes = onBlack(drawFigure([...looks, ...plain], options)).map(
    (shape, order) => ({
      // Her own dark hair keeps its ink.
      shape:
        shape.piece === undefined ? { ...shape, onBlack: undefined } : shape,
      key: `shape-${order}`,
    }),
  );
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
        <FigureDefs id={id} shapes={shapes.map(({ shape }) => shape)} />
      </defs>
      <g filter={`url(#${id}-wobble)`}>
        {shapes.map(({ shape, key }) =>
          shape.piece !== undefined && faded?.includes(shape.piece) ? (
            <g key={key} opacity={0.35}>
              <Piece shape={shape} id={id} />
            </g>
          ) : (
            <Piece key={key} shape={shape} id={id} />
          ),
        )}
      </g>
    </svg>
  );
}
