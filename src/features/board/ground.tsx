import type { Scene } from "@/features/pictures/scenery";
import { type Board, crestLine } from "./land";

type TreeKind =
  | "fir"
  | "leafy"
  | "capped"
  | "palm"
  | "cactus"
  | "tuft"
  | "lamp";

/**
 * The colors a landscape's own foreground fades through, so the hills below
 * the picture carry on from it, and what grows there. Taken from the pictures
 * in `public/scenery`.
 */
const GROUNDS: Record<
  Scene,
  { near: string; far: string; shade: string; trees: TreeKind[] }
> = {
  "snowy-mountains": {
    near: "#ffffff",
    far: "#e4ebf4",
    shade: "#9db3c4",
    trees: ["fir"],
  },
  "snowy-city": {
    near: "#ffffff",
    far: "#e4ebf4",
    shade: "#9db3c4",
    trees: ["capped", "lamp", "capped"],
  },
  "snowy-forest": {
    near: "#ffffff",
    far: "#e4ebf4",
    shade: "#9db3c4",
    trees: ["fir"],
  },
  mountains: {
    near: "#f2f4e8",
    far: "#e3ebd8",
    shade: "#9fb391",
    trees: ["fir"],
  },
  beach: {
    near: "#fef9ed",
    far: "#f8eedb",
    shade: "#cdb48c",
    trees: ["palm", "tuft", "tuft"],
  },
  city: {
    near: "#f9f7f2",
    far: "#eae9e5",
    shade: "#b3aea6",
    trees: ["leafy", "lamp", "leafy"],
  },
  "old-town": {
    near: "#f9f3e9",
    far: "#f0e7d8",
    shade: "#c0ab8e",
    trees: ["leafy", "lamp", "leafy"],
  },
  "harbor-city": {
    near: "#f9f3e9",
    far: "#ede6d8",
    shade: "#bcaa90",
    trees: ["leafy", "lamp", "leafy"],
  },
  brownstones: {
    near: "#f8f3ea",
    far: "#eee7dc",
    shade: "#bba993",
    trees: ["leafy", "lamp", "leafy"],
  },
  downtown: {
    near: "#f9f7f2",
    far: "#eae9e5",
    shade: "#b3aea6",
    trees: ["leafy", "lamp", "leafy"],
  },
  lake: { near: "#f2f4e8", far: "#e5ecda", shade: "#9fb391", trees: ["fir"] },
  forest: { near: "#f2f5e6", far: "#e3ebd8", shade: "#9fb391", trees: ["fir"] },
  desert: {
    near: "#fff1e2",
    far: "#f6e1c8",
    shade: "#cfa67f",
    trees: ["cactus", "tuft", "cactus"],
  },
  countryside: {
    near: "#f2f4e8",
    far: "#e5ecda",
    shade: "#9fb391",
    trees: ["leafy"],
  },
  brownstones: {
    near: "#f3ede3",
    far: "#eee7dc",
    shade: "#b9ab98",
    trees: ["leafy", "lamp", "leafy"],
  },
  "old-town": {
    near: "#f6efe2",
    far: "#f0e7d8",
    shade: "#bfae93",
    trees: ["leafy", "lamp", "leafy"],
  },
  downtown: {
    near: "#f3f2ee",
    far: "#eae9e5",
    shade: "#b3aea6",
    trees: ["leafy", "lamp", "leafy"],
  },
  "harbor-city": {
    near: "#f5efe4",
    far: "#ede6d8",
    shade: "#bcae97",
    trees: ["leafy", "lamp", "leafy"],
  },
};

/** What lies under the last hill, for the page behind the board. */
export const groundUnder = (scene: Scene) => GROUNDS[scene].far;

/**
 * The hills below the landscape, one for each day after the first, and the
 * trees on them. It only decorates.
 */
export function Ground({ board, scene }: { board: Board; scene: Scene }) {
  const { near, far, shade, trees } = GROUNDS[scene];
  const { width, height, days } = board;
  const later = days.slice(1);
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      <defs>
        <linearGradient id="board-hill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={near} />
          <stop offset="1" stopColor={far} />
        </linearGradient>
        <TreeShapes />
      </defs>
      {later.map(({ day, top }, index) => {
        const line = crestLine(width, index + 2);
        const deep = (later[index + 1]?.top ?? height) - top + 60;
        return (
          <g key={day} transform={`translate(0 ${top})`}>
            {/* The soft shadow a paper hill throws on the one behind it. */}
            {[11, 7, 3].map((wide) => (
              <path
                key={wide}
                d={line}
                fill="none"
                stroke={shade}
                strokeWidth={wide}
                opacity={0.16}
              />
            ))}
            <path d={`${line}V${deep}H0Z`} fill="url(#board-hill)" />
          </g>
        );
      })}
      {board.trees.map(({ x, y, scale, pick }) => (
        <use
          key={`${x} ${y}`}
          href={`#tree-${trees[Math.floor(pick * trees.length)]}`}
          transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(2)})`}
        />
      ))}
    </svg>
  );
}

/** Flat paper shapes in the pictures' own style, standing on 0, 0. */
function TreeShapes() {
  return (
    <>
      <g id="tree-fir">
        <ellipse cx="9" cy="0" rx="20" ry="4" fill="#4f7280" opacity="0.18" />
        <rect x="-2" y="-7" width="4" height="7" fill="#7a5442" />
        <path
          d="M0-60C-3-48-8-42-11-39Q-7-37-5-38C-8-30-13-26-16-23Q-10-21-7-22C-11-14-16-10-20-8Q-10-4 0-5Z"
          fill="#6b9488"
        />
        <path
          d="M0-60C3-48 8-42 11-39Q7-37 5-38C8-30 13-26 16-23Q10-21 7-22C11-14 16-10 20-8Q10-4 0-5Z"
          fill="#4b7468"
        />
      </g>
      <g id="tree-leafy">
        <ellipse cx="9" cy="0" rx="20" ry="4" fill="#5d6f55" opacity="0.18" />
        <rect x="-2" y="-18" width="4" height="18" fill="#8a6750" />
        <circle cx="0" cy="-33" r="17" fill="#7fa98b" />
        <path d="M0-50a17 17 0 0 1 0 34q9-17 0-34z" fill="#66937a" />
      </g>
      <g id="tree-capped">
        <use href="#tree-leafy" />
        <path
          d="M-16-39A17 17 0 0 1 16-39Q11-43 7-40Q2-45-4-40Q-10-44-16-39Z"
          fill="#ffffff"
        />
      </g>
      <g id="tree-palm">
        <ellipse cx="9" cy="0" rx="20" ry="4" fill="#a98b5f" opacity="0.24" />
        <path d="M-3 0Q-1-26 6-46L9-45Q3-24 3 0Z" fill="#a9825c" />
        <path
          d="M8-46Q-10-58-20-42Q-6-48 8-46Q-4-62 6-66Q14-58 8-46Q18-62 32-50Q18-52 8-46Q24-44 27-30Q18-40 8-46Q-4-42-9-28Q-8-42 8-46Z"
          fill="#5f9a86"
        />
      </g>
      <g id="tree-cactus">
        <ellipse cx="9" cy="0" rx="18" ry="4" fill="#a8764e" opacity="0.22" />
        <path
          d="M0 0V-44M0-16H-13V-30M0-22H13V-37"
          fill="none"
          stroke="#6f9f86"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M0 0h4.500v-44a4.500 4.500 0 0 0-4.500-4.500z"
          fill="#578a72"
        />
      </g>
      <g id="tree-tuft">
        <path
          d="M0 0Q-3-9-11-12M0 0Q-1-11-4-18M0 0Q1-11 5-18M0 0Q3-8 11-11"
          fill="none"
          stroke="#8fae7f"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
      <g id="tree-lamp">
        <ellipse cx="7" cy="0" rx="12" ry="3" fill="#4f6272" opacity="0.18" />
        <path
          d="M-3.500 0h7M0 0V-44"
          stroke="#48535f"
          strokeWidth="2.600"
          strokeLinecap="round"
        />
        <path d="M-5-57h10l-2 13h-6z" fill="#ffe3a0" />
        <path d="M-7-57h14l-4-5h-6z" fill="#48535f" />
      </g>
    </>
  );
}
