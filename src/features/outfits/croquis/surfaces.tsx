import type { ReactNode } from "react";
import type { Material, Print, Shape } from "./croquis";

/**
 * What a fabric looks like on top of its colour: a printed pattern (argyle,
 * leopard, stripes) and what it is made of (cable knit, leather, denim). Each
 * is an SVG fill laid over the colour wash, so any piece can take any of them.
 * Only the fills a drawing uses are put on the page.
 */

const INK = "#2b2420";
const PAPER = "#fbf9f3";

type Tone = "light" | "dark";

/** Whether a colour is dark enough to need a light pattern on top. */
export function isDark(hex: string): boolean {
  const value = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

const toneOn = (fill: string): Tone => (isDark(fill) ? "light" : "dark");

/** The fill that lays a shape's print over its colour. */
export function printFill(id: string, shape: Shape): string | undefined {
  return shape.print && shape.fill
    ? `url(#${id}-${shape.print}-${toneOn(shape.fill)})`
    : undefined;
}

/** The fill that lays a shape's material over its colour. */
export function materialFill(id: string, shape: Shape): string | undefined {
  return shape.material && shape.material !== "sheer" && shape.fill
    ? `url(#${id}-${shape.material}-${toneOn(shape.fill)})`
    : undefined;
}

function Tile({
  id,
  width,
  height,
  turn,
  children,
}: {
  id: string;
  width: number;
  height: number;
  turn?: number;
  children: ReactNode;
}) {
  return (
    <pattern
      id={id}
      width={width}
      height={height}
      patternUnits="userSpaceOnUse"
      patternTransform={turn ? `rotate(${turn})` : undefined}
    >
      {children}
    </pattern>
  );
}

const PRINTS: Record<Print, (id: string, color: string) => ReactNode> = {
  stripes: (id, color) => (
    <Tile id={id} width={8} height={8}>
      <rect width="8" height="3.1" fill={color} opacity=".78" />
    </Tile>
  ),
  // Fine and upright: a banker's shirt, a pinstripe suit.
  pinstripe: (id, color) => (
    <Tile id={id} width={5} height={8}>
      <path d="M1.5 0v8" stroke={color} strokeWidth=".9" opacity=".62" />
    </Tile>
  ),
  plaid: (id, color) => (
    <Tile id={id} width={15} height={15}>
      <rect width="15" height="4.5" fill={color} opacity=".42" />
      <rect width="4.5" height="15" fill={color} opacity=".42" />
      <rect x="9" width="1" height="15" fill={color} opacity=".5" />
      <rect y="9" width="15" height="1" fill={color} opacity=".5" />
    </Tile>
  ),
  gingham: (id, color) => (
    <Tile id={id} width={8} height={8}>
      <rect width="8" height="4" fill={color} opacity=".4" />
      <rect width="4" height="8" fill={color} opacity=".4" />
    </Tile>
  ),
  houndstooth: (id, color) => (
    <Tile id={id} width={8} height={8}>
      <path
        d="M0 0h4v4h-4zM4 0h2l-2 2zM8 0v2l-2 2h-2zM0 4h2l-2 2zM4 4v2l-2 2h-2z"
        fill={color}
        opacity=".8"
      />
    </Tile>
  ),
  argyle: (id, color) => (
    <Tile id={id} width={16} height={24}>
      <path d="M8 0L16 12L8 24L0 12Z" fill={color} opacity=".5" />
      <path
        d="M0 0L16 24M16 0L0 24"
        fill="none"
        stroke={color}
        strokeWidth=".7"
        strokeDasharray="1.6 1.3"
        opacity=".9"
      />
    </Tile>
  ),
  // Bands of a winter sweater: teeth, stars and dots, row over row.
  fairisle: (id, color) => (
    <Tile id={id} width={12} height={26}>
      <g fill={color} opacity=".85">
        <path d="M0 3.4L3 .4L6 3.4L9 .4L12 3.4V5L9 2L6 5L3 2L0 5Z" />
        <path d="M1.5 7h1.4v1.4h-1.4zM5.3 7h1.4v1.4h-1.4zM9.1 7h1.4v1.4h-1.4z" />
        <path d="M6 10.4L7.3 13L10 14.3L7.3 15.6L6 18.2L4.7 15.6L2 14.3L4.7 13Z" />
        <path d="M0 12.8L1.5 14.3L0 15.8ZM12 12.8L10.5 14.3L12 15.8Z" />
        <path d="M1.5 20.2h1.4v1.4h-1.4zM5.3 20.2h1.4v1.4h-1.4zM9.1 20.2h1.4v1.4h-1.4z" />
        <path d="M0 23.4h12v1.2h-12z" />
      </g>
    </Tile>
  ),
  dots: (id, color) => (
    <Tile id={id} width={9} height={9}>
      <circle cx="2.5" cy="2.5" r="1.5" fill={color} opacity=".85" />
      <circle cx="7" cy="7" r="1.5" fill={color} opacity=".85" />
    </Tile>
  ),
  floral: (id, color) => (
    <Tile id={id} width={17} height={17}>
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
    </Tile>
  ),
  // Leopard: the spots are always dark, whatever is underneath.
  // Open spots with a warm middle; on dark cloth the spots turn to tan.
  animal: (id, color) => (
    <Tile id={id} width={16} height={16} turn={12}>
      <g fill={color === PAPER ? "#7d5a34" : "#8a5a2c"} opacity=".75">
        <circle cx="4" cy="4.2" r="1.7" />
        <circle cx="12" cy="7.8" r="1.6" />
        <circle cx="5.4" cy="12.4" r="1.7" />
      </g>
      <g
        fill="none"
        stroke={color === PAPER ? "#e2bd86" : "#2f2118"}
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity=".9"
      >
        <path d="M2.2 5.6q-1-3 1.6-3.6M5.6 2.8q1.4 2-.6 3.6" />
        <path d="M10.2 8.8q-.6-2.8 1.8-3.2M13.8 7q.6 2.6-1.6 3.2" />
        <path d="M3.6 13.6q-.8-2.6 1.4-3.2M7 11.4q1 2.2-1 3.2" />
        <path d="M13.4 13.8l.1.1M9.2 1.6l.1.1" />
      </g>
    </Tile>
  ),
  zebra: (id, color) => (
    <Tile id={id} width={26} height={14} turn={-18}>
      <g fill={color} opacity=".88">
        <path d="M0 1q7 3.5 13 0t13 0v2.6q-7-3-13 .4t-13-.2z" />
        <path d="M0 8q5-2.5 9 .5q-5 1.6-9 2.2z" />
        <path d="M11 9.5q6-3.5 15-1.5v2.7q-8-1.6-13 1.4z" />
      </g>
    </Tile>
  ),
  tiger: (id, color) => (
    <Tile id={id} width={22} height={13} turn={8}>
      <g fill={color} opacity=".85">
        <path d="M0 1.5q6 2.4 11 .4l-1.4 2q-5 1-9.6-.6z" />
        <path d="M22 6.5q-6 2.4-11 .4l1.4 2q5 1 9.6-.6z" />
        <path d="M2 10q4 1.6 7 .2l-1 1.6q-3.4.6-6-.4z" />
      </g>
    </Tile>
  ),
  snake: (id, color) => (
    <Tile id={id} width={8} height={10}>
      <path
        d="M4 0l4 5l-4 5l-4-5z"
        fill={color}
        fillOpacity=".12"
        stroke={color}
        strokeWidth=".6"
        opacity=".7"
      />
      <path d="M4 3l1.6 2l-1.6 2l-1.6-2z" fill={color} opacity=".4" />
    </Tile>
  ),
  cow: (id, color) => (
    <Tile id={id} width={34} height={30}>
      <g fill={color} opacity=".9">
        <path d="M3 4q5-4 10-1q4 3 1 7q-2 4-7 3q-6-2-4-9z" />
        <path d="M20 14q6-3 10 1q3 5-2 8q-5 2-8-2q-3-4 0-7z" />
        <path d="M6 21q3-2 6 0q2 3-1 5q-4 1-6-1q-1-3 1-4z" />
        <path d="M24 1q3-1 5 1q1 3-2 4q-3 0-4-2q0-2 1-3z" />
      </g>
    </Tile>
  ),
  camo: (id) => (
    <Tile id={id} width={36} height={30}>
      <path
        d="M2 5q6-5 12-1q5 4 0 8q-4 4-9 2q-6-3-3-9zM20 16q7-3 11 2q3 6-3 8q-6 2-9-3q-2-4 1-7z"
        fill="#2f3a22"
        opacity=".75"
      />
      <path
        d="M18 2q5-2 9 1q3 4-2 6q-5 1-8-2q-1-3 1-5zM3 19q4-2 8 0q3 4-1 7q-5 2-8-1q-2-4 1-6z"
        fill="#b9a77a"
        opacity=".7"
      />
      <path
        d="M12 12q3-1 5 1q1 3-2 4q-3 0-4-2q0-2 1-3zM29 9q2-1 4 0q1 2-1 3q-2 0-3-1q0-1 0-2z"
        fill="#3b2a1c"
        opacity=".7"
      />
    </Tile>
  ),
};

const line = (color: string, width: number, opacity: number) => ({
  fill: "none",
  stroke: color,
  strokeWidth: width,
  opacity,
  strokeLinecap: "round" as const,
});

const MATERIALS: Record<
  Exclude<Material, "sheer">,
  (id: string, color: string) => ReactNode
> = {
  knit: (id, color) => (
    <Tile id={id} width={5} height={5}>
      <path d="M.5 1l2 3l2-3" {...line(color, 0.5, 0.22)} />
    </Tile>
  ),
  cable: (id, color) => (
    <Tile id={id} width={15} height={14}>
      <path
        d="M4.5 0c0 4 6 3 6 7s-6 3-6 7M10.5 0c0 4-6 3-6 7s6 3 6 7"
        {...line(color, 0.9, 0.5)}
      />
      <path d="M1.2 0v14M13.8 0v14" {...line(color, 0.6, 0.28)} />
    </Tile>
  ),
  ribbed: (id, color) => (
    <Tile id={id} width={3.6} height={8}>
      <path d="M1 0v8" {...line(color, 0.7, 0.32)} />
    </Tile>
  ),
  wool: (id, color) => (
    <Tile id={id} width={9} height={9}>
      <path
        d="M1 2l1.2.6M5.5 1l1 .9M3.2 5.2l1.3-.4M7.4 6l.9.9M1.4 7.6l1.1.3"
        {...line(color, 0.6, 0.3)}
      />
    </Tile>
  ),
  fuzzy: (id, color) => (
    <Tile id={id} width={9} height={9}>
      <path
        d="M1 3q1-.4 1.2-1.8M4.6 4.6q1-.4 1.2-1.8M7.6 2.2q.8-.4 1-1.6M2.6 8q1-.4 1.2-1.8M6.4 8.4q1-.4 1.2-1.8"
        {...line(color, 0.7, 0.42)}
      />
    </Tile>
  ),
  // A deep pile that falls: long locks, light and dark, one over another.
  fur: (id, color) => (
    <Tile id={id} width={13} height={15}>
      <path
        d="M2 1q1.6 2.6.6 5.8M5.8 3.4q1.8 2.4.8 6M10.4 0q1.4 3 .2 6.2M3.8 8.6q1.6 2.6.4 5.8M8.6 8q1.8 2.6.6 6M12.2 7.6q1 2.8-.2 5.6"
        {...line(color, 1, 0.42)}
      />
      <path
        d="M3.4 0q1.4 2.4.8 5M7.8 1.6q1.4 3 .4 6M1.2 7.4q1.4 2.8.4 5.8M6.4 10q1.2 2.2.4 5M11 9q1.2 2.4.4 5.6"
        {...line(color === PAPER ? INK : PAPER, 0.8, 0.4)}
      />
    </Tile>
  ),
  net: (id, color) => (
    <Tile id={id} width={6} height={7}>
      <path
        d="M0 0L6 7M6 0L0 7"
        {...line(color === PAPER ? INK : color, 0.6, 0.85)}
      />
    </Tile>
  ),
  denim: (id) => (
    <Tile id={id} width={4} height={4}>
      <path d="M-1 1l2-2M0 4l4-4M3 5l2-2" {...line(PAPER, 0.6, 0.26)} />
    </Tile>
  ),
  corduroy: (id, color) => (
    <Tile id={id} width={3} height={8}>
      <path d="M1 0v8" {...line(color, 1, 0.26)} />
    </Tile>
  ),
  tweed: (id) => (
    <Tile id={id} width={8} height={8}>
      <path d="M1 1h1.3M5 3h1.3M3 6.2h1.3" {...line(PAPER, 0.8, 0.6)} />
      <path d="M3.2 2h1.3M6.4 6h1.3M.4 4.4h1.3" {...line(INK, 0.8, 0.45)} />
    </Tile>
  ),
  quilted: (id, color) => (
    <Tile id={id} width={12} height={12}>
      <path d="M0 6L6 0L12 6L6 12Z" {...line(color, 0.6, 0.34)} />
    </Tile>
  ),
  lace: (id, color) => (
    <Tile id={id} width={10} height={10}>
      <g {...line(color, 0.6, 0.55)}>
        <circle cx="2.5" cy="2.5" r="1.9" />
        <circle cx="7.5" cy="7.5" r="1.9" />
        <path d="M5 0q2.5 2.5 5 0M0 10q2.5-2.5 5 0" />
      </g>
      <circle cx="7.5" cy="2.5" r=".7" fill={color} opacity=".5" />
      <circle cx="2.5" cy="7.5" r=".7" fill={color} opacity=".5" />
    </Tile>
  ),
  sequin: (id) => (
    <Tile id={id} width={6} height={6}>
      <circle cx="1.5" cy="1.5" r="1" fill="#fff" opacity=".6" />
      <circle cx="4.5" cy="4.5" r="1" fill="#fff" opacity=".35" />
      <circle cx="4.5" cy="1.5" r=".7" fill="#000" opacity=".22" />
      <circle cx="1.5" cy="4.5" r=".5" fill="#fff" opacity=".8" />
    </Tile>
  ),
  // The three below are light on the cloth, not marks: each shape gets its own.
  leather: (id) => (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset=".18" stopColor="#fff" stopOpacity="0" />
      <stop offset=".3" stopColor="#fff" stopOpacity=".42" />
      <stop offset=".42" stopColor="#fff" stopOpacity="0" />
      <stop offset=".8" stopColor="#000" stopOpacity=".18" />
    </linearGradient>
  ),
  satin: (id) => (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2=".6">
      <stop offset=".1" stopColor="#fff" stopOpacity=".05" />
      <stop offset=".26" stopColor="#fff" stopOpacity=".4" />
      <stop offset=".4" stopColor="#fff" stopOpacity=".04" />
      <stop offset=".62" stopColor="#fff" stopOpacity=".3" />
      <stop offset=".78" stopColor="#000" stopOpacity=".1" />
    </linearGradient>
  ),
  velvet: (id) => (
    <radialGradient id={id} cx=".45" cy=".4" r=".75">
      <stop offset="0" stopColor="#fff" stopOpacity=".14" />
      <stop offset=".55" stopColor="#000" stopOpacity=".06" />
      <stop offset="1" stopColor="#000" stopOpacity=".42" />
    </radialGradient>
  ),
};

/** The pattern and material fills these shapes use, for inside `<defs>`. */
export function SurfaceDefs({
  id,
  shapes,
}: {
  id: string;
  shapes: readonly Shape[];
}) {
  const used = new Map<string, ReactNode>();
  for (const shape of shapes) {
    if (!shape.fill) continue;
    const tone = toneOn(shape.fill);
    const color = tone === "light" ? PAPER : INK;
    if (shape.print) {
      const key = `${id}-${shape.print}-${tone}`;
      if (!used.has(key)) used.set(key, PRINTS[shape.print](key, color));
    }
    if (shape.material && shape.material !== "sheer") {
      const key = `${id}-${shape.material}-${tone}`;
      if (!used.has(key)) used.set(key, MATERIALS[shape.material](key, color));
    }
  }
  return (
    <>
      {[...used].map(([key, tile]) => (
        <g key={key}>{tile}</g>
      ))}
    </>
  );
}
