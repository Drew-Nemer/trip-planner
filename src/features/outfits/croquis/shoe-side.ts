/**
 * Shoes and boots from the side, for the small picture of a shoe on its own.
 * On the figure they are seen from the front, which says little at the size
 * of a tray tile: a sandal is two bars and a heel is a point.
 *
 * Drawn in a 100 by 100 box with the toe to the right and the ground at 90.
 */

import type { Look, Paint, Shape, ShoeStyle } from "./croquis";

/** What a part is made of: the piece's own colour, or one of the soles. */
type Wash = "own" | "paper" | "dark" | "cork" | "fuzzy";
type Part = readonly [d: string, wash: Wash];
export type Drawing = { parts: readonly Part[]; lines?: readonly string[] };

const SOLES = { paper: "#f7f3ea", dark: "#3a322d", cork: "#d8c3a0" } as const;

// A ballet flat's outline, which a Mary Jane shares.
const FLAT =
  "M10 62C14 60 18 61 20 65C27 76 44 78 58 68C68 67 88 74 93 83C94 87 92 88 88 88L16 88C11 88 8 72 10 62Z";
const TREAD =
  "M8 76L93 76L94 88L86 88L83 85L78 88L70 88L67 85L62 88L38 88L35 91L8 91Z";

const SIDES: Record<ShoeStyle, Drawing> = {
  sneakers: {
    parts: [
      [
        "M11 54C15 48 24 50 30 47L38 44C45 55 56 60 68 62C84 64 92 69 92 79L9 79C8 70 9 60 11 54Z",
        "own",
      ],
      ["M7 78L93 78C95 84 93 89 88 89L13 89C8 89 6 84 7 78Z", "paper"],
    ],
    lines: ["M39 56L46 49", "M47 61L54 54", "M56 64L62 57", "M13 60L25 62"],
  },
  hightops: {
    parts: [
      [
        "M14 22L42 20C42 34 43 44 48 52C56 60 66 62 74 64C86 66 92 71 92 79L9 79C9 60 13 44 14 22Z",
        "own",
      ],
      ["M78 65C88 67 93 72 92 79L74 79C73 73 74 68 78 65Z", "paper"],
      ["M7 78L93 78C95 84 93 89 88 89L13 89C8 89 6 84 7 78Z", "paper"],
    ],
    lines: [
      "M34 29L43 27",
      "M35 37L44 35",
      "M37 45L46 42",
      "M41 53L50 48",
      "M49 60L57 54",
    ],
  },
  flats: {
    parts: [[FLAT, "own"]],
    lines: ["M60 69C54 63 54 76 60 69C66 63 67 76 60 69"],
  },
  loafers: {
    parts: [
      [
        "M10 56C15 53 22 54 26 58C34 65 45 64 53 56C64 55 88 64 92 80L9 80C8 70 8 62 10 56Z",
        "own",
      ],
      ["M8 79L93 79L93 85L34 85L33 90L8 90Z", "dark"],
    ],
    lines: ["M43 63C50 65 57 71 59 79", "M53 56C61 60 67 68 69 78"],
  },
  maryjanes: {
    parts: [
      ["M22 70C25 44 53 42 58 69L52 72C48 52 32 53 28 75Z", "own"],
      [FLAT, "own"],
    ],
    lines: ["M39 50L43 56"],
  },
  mules: {
    parts: [
      ["M43 58C57 50 87 62 92 80L38 80C36 71 38 63 43 58Z", "own"],
      ["M8 77C20 77 30 79 42 79L93 79L93 85L30 85L29 90L9 90Z", "cork"],
    ],
  },
  slippers: {
    parts: [
      ["M44 54C60 50 88 60 92 80L38 80Z", "own"],
      [
        "M38 50C45 45 53 49 52 57C51 66 47 74 45 81L29 81C28 70 31 56 38 50Z",
        "fuzzy",
      ],
      [
        "M8 78C24 76 40 80 93 79C95 85 93 88 88 88L13 88C8 88 6 83 8 78Z",
        "fuzzy",
      ],
    ],
  },
  sandals: {
    parts: [
      ["M60 80C62 58 80 58 87 80L78 81C75 71 70 71 69 81Z", "own"],
      ["M28 79C30 50 52 50 58 80L48 81C46 66 39 66 38 80Z", "own"],
      [
        "M7 77C22 75 40 80 58 80C72 80 84 77 93 79C95 85 93 89 88 89L13 89C7 89 5 82 7 77Z",
        "cork",
      ],
    ],
  },
  strappy: {
    parts: [
      ["M10 25C16 19 34 18 41 23L41 30C33 26 18 27 11 32Z", "own"],
      ["M10 28L16 29C14 38 15 46 18 53L11 53C8 45 8 36 10 28Z", "own"],
      ["M62 82C65 62 80 63 87 84L79 85C76 74 71 74 70 84Z", "own"],
      [
        "M10 50C18 48 24 54 31 62C40 73 52 80 66 81C78 81 88 80 94 84C95 88 93 90 88 90L66 90C50 90 38 80 26 68L20 91L16 91L13 64C9 60 8 54 10 50Z",
        "own",
      ],
    ],
  },
  heels: {
    parts: [
      ["M10 46L31 56C25 66 22 78 21.5 92L14.5 92C15 76 13 60 10 46Z", "own"],
      // The lining, where the foot goes in.
      ["M12 21C24 22 34 52 62 62L60 70C38 68 20 50 12 21Z", "paper"],
      [
        "M8 22C11 18 16 18 18 23C24 46 40 66 60 66C70 62 90 70 97 84C98 89 96 91 91 91L74 91C55 91 42 78 31 58L11 51C5 44 5 31 8 22Z",
        "own",
      ],
    ],
  },
  platforms: {
    parts: [
      ["M11 58L32 66L30 92L12 92Z", "cork"],
      ["M50 78C62 85 80 84 95 80L95 92L56 92Z", "cork"],
      [
        "M10 36C13 33 18 35 21 40C29 54 43 60 57 56C68 56 90 67 95 81C86 85 72 86 62 84C48 80 38 72 27 63L12 59C8 52 8 42 10 36Z",
        "own",
      ],
    ],
  },
  ankle: {
    parts: [
      [
        "M16 22L46 22C44 36 45 46 52 53C64 61 88 62 92 80L12 80C12 60 16 42 16 22Z",
        "own",
      ],
      ["M11 79L93 79L93 84L35 84L33 91L12 91Z", "dark"],
    ],
    lines: ["M30 23L29 62", "M29 62L33 66"],
  },
  chelsea: {
    parts: [
      [
        "M16 22L46 22C44 36 45 46 52 53C64 61 88 62 92 80L12 80C12 60 16 42 16 22Z",
        "own",
      ],
      ["M25 23L39 23L36 48L29 48Z", "dark"],
      ["M11 79L93 79L93 84L35 84L33 91L12 91Z", "dark"],
    ],
  },
  chunky: {
    parts: [
      [
        "M15 16L46 16C44 32 45 42 52 49C64 57 90 58 93 77L10 77C11 56 15 38 15 16Z",
        "own",
      ],
      [TREAD, "dark"],
    ],
    lines: [
      "M36 23L46 21",
      "M36 31L46 29",
      "M37 39L47 36",
      "M41 47L50 42",
      "M48 54L55 47",
    ],
  },
  snow: {
    parts: [
      [
        "M14 18L48 18C46 34 47 42 53 48C66 56 90 58 93 77L10 77C10 56 14 38 14 18Z",
        "own",
      ],
      [
        "M12 10C24 6 40 6 51 10C54 16 54 22 51 26C40 30 24 30 12 26C8 22 8 16 12 10Z",
        "fuzzy",
      ],
      [TREAD, "dark"],
    ],
    lines: ["M12 62C30 58 44 58 58 53"],
  },
  rain: {
    parts: [
      [
        "M18 8L48 8C46 32 46 44 53 52C66 60 90 61 93 78L12 78C12 54 18 36 18 8Z",
        "own",
      ],
      ["M10 77L94 77L94 85L38 85L36 91L10 91Z", "dark"],
    ],
    lines: ["M18 16L47 16", "M12 70C40 68 66 72 91 70"],
  },
  cowboy: {
    parts: [
      ["M10 78L36 78L30 92L13 92Z", "dark"],
      [
        "M13 12C19 5 24 12 31 20C37 12 43 5 49 12C47 32 45 46 51 54C64 62 88 68 97 83C96 86 93 87 88 87L46 87C40 87 38 82 32 81L11 81C11 58 15 36 13 12Z",
        "own",
      ],
    ],
    lines: [
      "M20 22C24 28 27 34 31 40C35 34 38 28 42 22",
      "M19 34C24 40 27 46 31 52C35 46 38 40 42 34",
      "M58 68C64 72 72 72 78 74",
    ],
  },
  knee: {
    parts: [
      [
        "M28 3L57 3C58 22 51 40 51 58C52 68 58 71 68 73C80 75 88 80 89 88L31 88C27 66 29 30 28 3Z",
        "own",
      ],
      ["M30 87L90 87L90 91L48 91L46 96L31 96Z", "dark"],
    ],
  },
  otk: {
    parts: [
      [
        "M31 2L65 2C64 14 61 24 57 36C53 50 53 58 54 66C56 72 60 75 69 77C79 79 86 82 87 89L37 89C32 68 37 54 35 36C33 24 32 14 31 2Z",
        "own",
      ],
      ["M36 88L88 88L88 92L52 92L50 97L37 97Z", "dark"],
    ],
    lines: ["M34 26C42 30 52 30 60 26"],
  },
};

/** One shoe from the side. */
export const shoeSide = (look: Extract<Look, { draw: "shoes" }>): Shape[] =>
  painted(SIDES[look.style], look);

/** A drawing in the piece's own colour, print and material. */
export function painted({ parts, lines = [] }: Drawing, look: Paint): Shape[] {
  return [
    ...parts.map(
      ([d, wash]): Shape =>
        wash === "own"
          ? {
              d,
              fill: look.color,
              print: look.print,
              material: look.material,
              sketch: !look.colorKnown,
            }
          : wash === "fuzzy"
            ? { d, fill: SOLES.paper, material: "fuzzy" }
            : { d, fill: SOLES[wash] },
    ),
    ...lines.map((d): Shape => ({ d, line: "detail" })),
  ];
}
