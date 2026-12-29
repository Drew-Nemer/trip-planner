/**
 * Shoes and boots from the side, for the small picture of a shoe on its own.
 * On the figure they are seen from the front, which says little at the size
 * of a tray tile: a sandal is two bars and a heel is a point.
 *
 * Drawn in a 100 by 100 box with the toe to the right and the ground at 90.
 */

import type { Look, Paint, Shape, ShoeStyle } from "./croquis";
import { shaggy } from "./fur";

/** What a part is made of: the piece's own colour, or one of the soles. */
type Wash = "own" | "paper" | "dark" | "cork" | "metal" | "fuzzy";
type Part = readonly [d: string, wash: Wash];
export type Drawing = { parts: readonly Part[]; lines?: readonly string[] };

const SOLES = {
  paper: "#f7f3ea",
  dark: "#3a322d",
  cork: "#d8c3a0",
  metal: "#c5c7ca",
} as const;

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
  kitten: {
    parts: [
      ["M12 60L29 68C25 75 24 82 24 91L17.5 91C17.5 80 15 70 12 60Z", "own"],
      ["M13 42C25 43 36 60 60 66L58 73C38 71 20 64 13 42Z", "paper"],
      [
        "M9 43C12 39 17 39 19 44C26 60 42 70 60 70C71 66 90 73 97 85C98 89 96 91 91 91L70 91C52 91 42 83 30 71L12 67C6 61 6 50 9 43Z",
        "own",
      ],
    ],
  },
  block: {
    parts: [
      ["M10 46L33 58C32 70 32 80 33 92L11 92C12 76 12 60 10 46Z", "own"],
      ["M12 21C24 22 34 52 62 62L60 70C38 68 20 50 12 21Z", "paper"],
      [
        "M8 22C11 18 16 18 18 23C24 46 40 66 60 66C70 62 90 70 97 84C98 89 96 91 91 91L74 91C55 91 42 78 31 58L11 51C5 44 5 31 8 22Z",
        "own",
      ],
    ],
  },
  slingbacks: {
    parts: [
      ["M11 60L25 68C22 76 21 84 21 92L15 92C15 80 13 70 11 60Z", "own"],
      ["M10 54C10 30 32 34 52 66L47 68C32 42 17 40 15 56Z", "own"],
      [
        "M9 54C13 51 17 53 21 58C31 69 42 77 58 80L54 90C38 85 26 75 12 66C7 62 7 57 9 54Z",
        "paper",
      ],
      [
        "M42 71C50 74 60 72 66 68C77 67 91 73 97 85C98 89 96 91 91 91L72 91C58 91 48 85 38 77Z",
        "own",
      ],
    ],
  },
  wedges: {
    parts: [
      ["M10 57C30 63 50 76 95 80L95 92L12 92Z", "cork"],
      [
        "M10 36C13 33 18 35 21 40C29 54 43 60 57 56C68 56 90 67 95 81C86 85 72 86 62 84C48 80 38 72 27 63L12 59C8 52 8 42 10 36Z",
        "own",
      ],
    ],
    lines: ["M12 72C40 78 64 88 95 88", "M12 82C30 84 50 91 70 91"],
  },
  flipflops: {
    parts: [
      ["M34 80C40 58 62 54 79 72L78 79L73 78C60 64 48 66 43 81Z", "own"],
      ["M73 68L79 69L80 81L74 81Z", "own"],
      [
        "M7 78C22 76 40 81 58 81C72 81 84 78 93 80C95 85 93 88 88 88L13 88C7 88 5 83 7 78Z",
        "own",
      ],
    ],
    lines: ["M8 82C40 85 70 84 93 83"],
  },
  oxfords: {
    parts: [
      [
        "M10 52C15 48 24 49 30 50L40 45C47 55 58 61 70 63C85 65 92 71 92 80L9 80C8 70 8 59 10 52Z",
        "own",
      ],
      ["M8 79L93 79L93 85L34 85L33 90L8 90Z", "dark"],
    ],
    lines: [
      "M41 55L48 48",
      "M47 60L54 53",
      "M54 64L60 57",
      "M76 65C71 69 70 75 71 79",
      "M30 50C34 58 36 68 36 79",
    ],
  },
  ski: {
    parts: [
      [
        "M22 9L54 7C55 24 55 38 59 48C72 54 92 60 96 77L96 85L10 85L10 74C15 58 19 34 22 9Z",
        "own",
      ],
      ["M20 5L55 3L56 13L20 15Z", "dark"],
      ["M7 84L97 84L97 92L78 92L76 88L34 88L32 92L7 92Z", "dark"],
      ["M36 23L57 20L58 26L36 29Z", "metal"],
      ["M35 39L59 35L61 41L35 45Z", "metal"],
      ["M46 57L68 50L71 56L49 63Z", "metal"],
      ["M62 69L84 61L88 66L66 75Z", "metal"],
    ],
    lines: ["M16 50C30 48 46 50 59 48"],
  },
  skates: {
    parts: [
      [
        "M6 82C4 82 3 89 8 90L88 90C96 90 98 82 95 77L92 78C92 82 90 84 86 84Z",
        "metal",
      ],
      ["M20 70L32 70L30 85L23 85Z", "metal"],
      ["M66 70L78 70L75 85L69 85Z", "metal"],
      [
        "M18 6L46 6C45 24 46 34 52 42C64 50 88 52 92 66L92 72L12 72C12 50 17 28 18 6Z",
        "own",
      ],
    ],
    lines: [
      "M37 14L46 12",
      "M37 22L46 20",
      "M38 30L47 28",
      "M42 38L50 34",
      "M49 46L56 40",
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
              d: look.material === "fur" ? shaggy(d, 1.15) : d,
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
