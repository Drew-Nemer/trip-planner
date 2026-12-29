/**
 * Bags, gloves and jewellery on their own, for small pictures. On the figure
 * a bag is mostly strap and a glove is a sliver beside each hip, which says
 * nothing at the size of a hanger.
 *
 * Drawn in a 100 by 100 box, like the shoes.
 */

import type { BagStyle, HoseHeight, Look } from "./croquis";
import type { Drawing } from "./shoe-side";

type AccessoryStyle = Extract<Look, { draw: "accessory" }>["style"];

/** A ring seen from the front, with a hole in the middle. */
const ring = (x: number, y: number, rx: number, ry: number, thick: number) => {
  const [ix, iy] = [rx - thick, ry - thick];
  return (
    `M${x - rx} ${y}a${rx} ${ry} 0 1 1 ${2 * rx} 0a${rx} ${ry} 0 1 1 ${-2 * rx} 0Z` +
    `M${x - ix} ${y}a${ix} ${iy} 0 1 0 ${2 * ix} 0a${ix} ${iy} 0 1 0 ${-2 * ix} 0Z`
  );
};
const disc = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;

const BAGS: Partial<Record<BagStyle, Drawing>> = {
  crossbody: {
    parts: [
      ["M20 62C2 -14 98 -14 80 62L77 62C92 -9 8 -9 23 62Z", "own"],
      [
        "M17 60C17 56 20 53 24 53L76 53C80 53 83 56 83 60L83 85C83 90 80 93 75 93L25 93C20 93 17 90 17 85Z",
        "own",
      ],
    ],
    lines: ["M17 62C33 78 67 78 83 62", disc(50, 74, 3)],
  },
  shoulder: {
    parts: [
      ["M22 50C26 4 74 4 78 50L74 50C70 10 30 10 26 50Z", "own"],
      [
        "M10 54C10 48 14 45 20 45L80 45C86 45 90 48 90 54C90 78 76 90 50 90C24 90 10 78 10 54Z",
        "own",
      ],
    ],
    lines: ["M11 60C30 67 70 67 89 60"],
  },
  mini: {
    parts: [
      ["M30 60C20 -4 80 -4 70 60L67 60C76 1 24 1 33 60Z", "own"],
      [
        "M24 60C24 56 27 54 31 54L69 54C73 54 76 56 76 60L76 84C76 89 73 91 69 91L31 91C27 91 24 89 24 84Z",
        "own",
      ],
    ],
    lines: ["M24 62C36 75 64 75 76 62", disc(50, 71.5, 2.6)],
  },
  bucket: {
    parts: [
      ["M28 42C28 4 72 4 72 42L66 42C66 13 34 13 34 42Z", "own"],
      ["M24 40L76 40L85 84C85 90 81 93 76 93L24 93C19 93 15 90 15 84Z", "own"],
    ],
    lines: ["M22 51C40 56 60 56 78 51", "M47 54L41 70", "M53 54L60 69"],
  },
  tote: {
    parts: [
      ["M31 42C31 2 69 2 69 42L63 42C63 11 37 11 37 42Z", "own"],
      ["M15 38L85 38L91 93L9 93Z", "own"],
    ],
    lines: ["M14.5 46L85.5 46", "M34 38L34 50", "M66 38L66 50"],
  },
};

const ACCESSORIES: Partial<Record<AccessoryStyle, Drawing>> = {
  gloves: {
    parts: [
      [
        "M34 93L34 64C28 58 22 51 17 44C13 37 20 31 26 36L35 45L32 19C31 11 41 10 42.5 18L46 38L46 12C46 4 56 4 56 12L56.5 38L61 16C63 8 72 10 71 18L67 42L73 30C76 23 84 26 82 34L74 60L72 68L72 93Z",
        "own",
      ],
    ],
    lines: ["M34 80C46 83 60 83 72 80", "M46 38L46.5 46", "M56.5 38L56 46"],
  },
  mittens: {
    parts: [
      [
        "M34 93L34 66C24 60 17 51 14 42C11 32 22 27 29 35L36 43L36 28C36 0 76 0 76 30L74 93Z",
        "own",
      ],
    ],
    lines: ["M34 78L74.5 78", "M44 79L44 92", "M54 79L54 92", "M64 79L64 92"],
  },
  "ski-gloves": {
    parts: [
      [
        "M30 74C24 66 16 58 12 50C8 42 17 35 24 41L33 49L31 22C30 12 42 11 44 20L46 38L47 14C47 4 59 4 59 14L59.5 38L63 18C65 9 76 11 75 21L72 42L76 34C80 27 88 31 86 39L78 62L76 74Z",
        "own",
      ],
      ["M28 74L78 74L82 95L24 95Z", "own"],
      ["M28 70L78 70L79 78L27 78Z", "dark"],
    ],
    lines: ["M46 38L46.5 48", "M59.5 38L59 48", "M27 88L80 88"],
  },
  "opera-gloves": {
    parts: [
      [
        "M22 96C26 76 32 56 40 40C44 32 44 22 48 14C51 6 58 6 60 12L72 8C80 8 80 14 74 17L64 21C64 32 60 42 56 50C50 64 46 80 44 98Z",
        "own",
      ],
    ],
    lines: ["M52 12L50 20", "M36 52C42 52 48 54 54 56", "M24 90L44.6 93"],
  },
  "fingerless-gloves": {
    parts: [
      [
        "M34 95L34 62C28 56 23 50 19 44L30 34L36 42L35 26L74 26L73 60L73 95Z",
        "own",
      ],
    ],
    lines: [
      "M35 33L74 33",
      "M45 27L45 40",
      "M55 27L55 40",
      "M65 27L65 40",
      "M34 86L73 86",
    ],
  },
  ring: {
    parts: [
      [ring(51, 62, 30, 30, 7), "own"],
      ["M38 20L64 20L72 32L51 50L30 32Z", "paper"],
    ],
    lines: [
      "M30 32L72 32",
      "M42 32L51 49L60 32",
      "M42 32L46 20",
      "M60 32L56 20",
    ],
  },
  anklet: {
    parts: [
      [ring(51, 42, 42, 24, 4), "own"],
      [disc(51, 72, 8), "own"],
      [disc(30, 67, 4), "own"],
      [disc(72, 67, 4), "own"],
    ],
  },
  suspenders: {
    parts: [
      ["M22 8L31 8L54 58L48 62Z", "own"],
      ["M80 8L71 8L48 58L54 62Z", "own"],
      ["M47.5 58L54.5 58L54.5 84L47.5 84Z", "own"],
      ["M20 2L33 2L33 12L20 12Z", "metal"],
      ["M69 2L82 2L82 12L69 12Z", "metal"],
      ["M44.5 82L57.5 82L57.5 94L44.5 94Z", "metal"],
    ],
  },
  "fur-hat": {
    parts: [
      ["M24 58C20 14 82 14 78 58Z", "own"],
      ["M14 54C30 46 72 46 88 54L88 80C70 72 32 72 14 80Z", "own"],
    ],
  },
  hoops: {
    parts: [
      [ring(28, 56, 21, 21, 5.5), "own"],
      [ring(74, 56, 21, 21, 5.5), "own"],
    ],
  },
  earrings: {
    parts: [
      [
        "M30 36C38 50 45 58 45 68C45 77 38 83 30 83C22 83 15 77 15 68C15 58 22 50 30 36Z",
        "own",
      ],
      [
        "M72 36C80 50 87 58 87 68C87 77 80 83 72 83C64 83 57 77 57 68C57 58 64 50 72 36Z",
        "own",
      ],
      [disc(30, 28, 7), "own"],
      [disc(72, 28, 7), "own"],
    ],
  },
  studs: {
    parts: [
      [disc(29, 50, 17), "own"],
      [disc(73, 50, 17), "own"],
    ],
    lines: ["M20 48C21 42 25 39 30 39", "M64 48C65 42 69 39 74 39"],
  },
  bracelet: { parts: [[ring(51, 50, 42, 26, 9), "own"]] },
  cufflinks: {
    parts: [
      ["M28 46L36 46L36 74L28 74Z", "own"],
      ["M18 72L46 72L46 82L18 82Z", "own"],
      [disc(32, 34, 17), "own"],
      ["M66 46L74 46L74 74L66 74Z", "own"],
      ["M56 72L84 72L84 82L56 82Z", "own"],
      [disc(70, 34, 17), "own"],
    ],
    lines: [disc(32, 34, 11), disc(70, 34, 11)],
  },
  watch: {
    parts: [
      ["M37 4L65 4L68 34L34 34Z", "own"],
      ["M34 66L68 66L65 96L37 96Z", "own"],
      [disc(51, 50, 25), "paper"],
    ],
    lines: ["M51 50L51 35", "M51 50L61 55", "M43 12L59 12", "M43 88L59 88"],
  },
  headband: {
    parts: [["M10 80C0 8 102 8 92 80L79 80C85 30 17 30 23 80Z", "own"]],
  },
  scarf: {
    parts: [
      ["M30 38L50 42L43 86L20 82Z", "own"],
      ["M50 40L70 34L80 84L58 90Z", "own"],
      [
        "M24 10C36 26 66 26 78 10C90 16 90 32 78 40C62 52 40 52 24 40C12 32 12 16 24 10Z",
        "own",
      ],
    ],
    lines: [
      "M26 30C40 40 62 40 76 28",
      "M24 83L23 91",
      "M32 84.5L31 92",
      "M40 85.5L39 93",
      "M62 89L64 96",
      "M69 87L71 95",
      "M76 85L78 93",
    ],
  },
};

/** How a piece looks lying on its own, where that differs from it being worn. */
export function stillOf(look: Look): Drawing | undefined {
  if (look.draw === "bag") return BAGS[look.style];
  if (look.draw === "accessory") return ACCESSORIES[look.style];
  if (look.draw === "tights") return STOCKINGS[look.height];
  if (look.draw === "socks") return SOCKS[look.height];
}

/** Two legs side by side, without the rest of her: `top` is where they end. */
const stockings = (top: number, band: boolean): Drawing => {
  const leg = (x: number, side: 1 | -1) =>
    `M${x - 12} ${top}L${x + 12} ${top}C${x + 11} 48 ${x + 8} 60 ${x + 6} 80` +
    `C${x + 6} 84 ${x + (side > 0 ? 13 : 6)} 90 ${x + (side > 0 ? 16 : 5)} 95` +
    `L${x - (side > 0 ? 5 : 16)} 95` +
    `C${x - (side > 0 ? 6 : 13)} 90 ${x - 6} 84 ${x - 6} 80C${x - 8} 60 ${x - 11} 48 ${x - 12} ${top}Z`;
  return {
    parts: [
      [leg(35, -1), "own"],
      [leg(67, 1), "own"],
    ],
    lines: band
      ? [`M23.6 ${top + 8}L46.4 ${top + 8}`, `M55.6 ${top + 8}L78.4 ${top + 8}`]
      : [],
  };
};
const STOCKINGS: Record<HoseHeight, Drawing> = {
  waist: {
    parts: [
      [
        "M38 3L64 3C66 10 68 17 68 25C68 42 66 53 64 63C63 73 62 80 62 86C63 90 68 92 71 96L57 96C55 92 55 88 55 84C55 64 54 45 51 28C48 45 47 64 47 84C47 88 47 92 45 96L31 96C34 92 39 90 40 86C40 80 39 73 38 63C36 53 34 42 34 25C34 17 36 10 38 3Z",
        "own",
      ],
    ],
    lines: ["M37 8C44 9.5 58 9.5 65 8", "M51 9L51 28"],
  },
  thigh: stockings(5, true),
  knee: stockings(26, true),
  crew: stockings(52, false),
  ankle: stockings(66, false),
};

/** A sock folded flat. `top` is how far up the leg it comes. */
const sock = (top: number): Drawing => ({
  parts: [
    [
      `M32 ${top}L62 ${top}L62 48C62 56 68 60 80 66C94 73 92 92 76 92L50 92C38 92 32 84 32 72Z`,
      "own",
    ],
  ],
  lines: [
    `M32 ${top + 9}L62 ${top + 9}`,
    ...[40, 47, 54].map((x) => `M${x} ${top + 1}L${x} ${top + 8}`),
    "M33 74C42 68 48 74 48 91",
  ],
});
const SOCKS: Record<HoseHeight, Drawing> = {
  ankle: sock(42),
  crew: sock(24),
  knee: sock(4),
  thigh: stockings(5, true),
  waist: stockings(5, true),
};
