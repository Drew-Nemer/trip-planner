import { useId } from "react";
import {
  drawFigure,
  FACE_VIEW_BOX,
  type FigureOptions,
  type Look,
  type Shape,
  VIEW_BOX,
} from "./croquis";

const INK = "#2b2420";
const PAPER = "#fbf9f3";

/** Whether a colour is dark enough to need a light print on top. */
function isDark(hex: string): boolean {
  const value = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

/** The printed patterns, once in a light tone and once in a dark one. */
function Prints({ id, tone }: { id: string; tone: "light" | "dark" }) {
  const color = tone === "light" ? PAPER : INK;
  return (
    <>
      <pattern
        id={`${id}-stripes-${tone}`}
        width="8"
        height="8"
        patternUnits="userSpaceOnUse"
      >
        <rect width="8" height="3.1" fill={color} opacity=".78" />
      </pattern>
      <pattern
        id={`${id}-plaid-${tone}`}
        width="15"
        height="15"
        patternUnits="userSpaceOnUse"
      >
        <rect width="15" height="4.5" fill={color} opacity=".42" />
        <rect width="4.5" height="15" fill={color} opacity=".42" />
        <rect x="9" width="1" height="15" fill={color} opacity=".5" />
        <rect y="9" width="15" height="1" fill={color} opacity=".5" />
      </pattern>
      <pattern
        id={`${id}-dots-${tone}`}
        width="9"
        height="9"
        patternUnits="userSpaceOnUse"
      >
        <circle cx="2.5" cy="2.5" r="1.5" fill={color} opacity=".85" />
        <circle cx="7" cy="7" r="1.5" fill={color} opacity=".85" />
      </pattern>
      <pattern
        id={`${id}-floral-${tone}`}
        width="17"
        height="17"
        patternUnits="userSpaceOnUse"
      >
        <g fill={color} opacity=".85">
          <circle cx="4" cy="4" r="1.6" />
          <circle cx="6.6" cy="5.2" r="1.6" />
          <circle cx="4.6" cy="6.8" r="1.6" />
          <circle cx="12.5" cy="12" r="1.5" />
          <circle cx="14.6" cy="13.6" r="1.5" />
          <circle cx="12.2" cy="14.6" r="1.5" />
        </g>
        <circle cx="5.1" cy="5.3" r=".9" fill="#e0822f" />
        <circle cx="13.1" cy="13.4" r=".9" fill="#e0822f" />
      </pattern>
      <pattern
        id={`${id}-animal-${tone}`}
        width="16"
        height="16"
        patternUnits="userSpaceOnUse"
      >
        <g fill="#3a2a1e" opacity=".8">
          <path d="M2 3q2-2 4 0q-1 3-3 2z" />
          <path d="M10 6q3-1 3 2q-2 2-4 0z" />
          <path d="M4 11q2-1 3 1q-1 3-3 2z" />
          <path d="M12 13q2-2 3 0q0 2-2 2z" />
        </g>
      </pattern>
    </>
  );
}

/** One shape: colour wash, print, soft shading, then the ink line on top. */
function Piece({ shape, id }: { shape: Shape; id: string }) {
  const line = shape.line ?? "ink";
  return (
    <>
      {shape.fill && (
        <>
          {/* Nudged off the line, the way marker colour sits in a sketch. */}
          <path
            d={shape.d}
            fill={shape.fill}
            opacity={shape.opacity}
            transform="translate(1 .7)"
          />
          {shape.sketch && <path d={shape.d} fill={`url(#${id}-hatch)`} />}
          {shape.print && (
            <path
              d={shape.d}
              fill={`url(#${id}-${shape.print}-${isDark(shape.fill) ? "light" : "dark"})`}
            />
          )}
          <path d={shape.d} fill={`url(#${id}-volume)`} />
        </>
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
        />
      )}
    </>
  );
}

/**
 * The fashion-sketch figure wearing the given looks. Plain SVG with no
 * client code, so it renders on the server and can be shown at any size.
 */
export function CroquisFigure({
  looks,
  label,
  className,
  crop = "figure",
  ...options
}: {
  looks: readonly Look[];
  /** What a screen reader says, such as "Saturday dinner outfit". */
  label: string;
  className?: string;
  /** "face" shows the head alone, for a person's avatar. */
  crop?: "figure" | "face";
} & FigureOptions) {
  const id = useId();
  const shapes = drawFigure(looks, options).map((shape, order) => ({
    shape,
    key: `shape-${order}`,
  }));
  return (
    <svg
      viewBox={crop === "face" ? FACE_VIEW_BOX : VIEW_BOX}
      role="img"
      aria-label={label}
      className={className}
    >
      <defs>
        {/* A slight wobble turns the exact curves into a hand-drawn line. */}
        <filter
          id={`${id}-wobble`}
          filterUnits="userSpaceOnUse"
          x="0"
          y="-10"
          width="240"
          height="570"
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
        <Prints id={id} tone="light" />
        <Prints id={id} tone="dark" />
      </defs>
      <g filter={`url(#${id}-wobble)`}>
        {shapes.map(({ shape, key }) => (
          <Piece key={key} shape={shape} id={id} />
        ))}
      </g>
    </svg>
  );
}
