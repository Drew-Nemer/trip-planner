// Flat drawings of garments, as plain data: the picture beside a packing row,
// and the stand-in for pieces the figure does not draw (a bra, socks, pyjamas).
// Every shape sits in the same 100 by 100 box. Nothing here touches the screen.
//
// The first 43 shapes are adapted from the MIT-licensed Pocket Wardrobe,
// Copyright (c) 2026 Aleksandar Bjelosevic (web/src/components/Garment.tsx).
// Its notice is in THIRD_PARTY_NOTICES.md. The shapes under "Ours" and the
// way a name is matched to a shape are our own.

/** The box every shape is drawn in, with a little room for the outline. */
export const GARMENT_VIEW_BOX = "-2 -4 104 104";

export type GarmentPart = {
  d: string;
  /** "piece" (the usual) takes the piece's colour, "paper" stays white, "none" is a line only. */
  fill?: "piece" | "paper" | "none";
  /** Drawn on top of the body instead of behind it. */
  over?: true;
};

export type GarmentDrawing = {
  /** The outline, filled with the piece's colour. */
  body: string;
  /** For clear things, such as glasses: the body stays paper white. */
  paper?: true;
  /** Hoods, soles, handles and the like. */
  parts?: GarmentPart[];
  /** Seams and plackets, left out when the picture is small. */
  lines?: string[];
  /** Buttons, left out when the picture is small. */
  dots?: [number, number][];
};

const SHAPES = {
  tshirt: {
    body: "M35 17 L21 23 L11 40 L23 46 L28 39 L28 86 L72 86 L72 39 L77 46 L89 40 L79 23 L65 17 Q50 27 35 17Z",
    lines: ["M40 18 Q50 27 60 18"],
  },
  tank: {
    body: "M38 12 L40 28 Q33 38 31 52 L31 88 L69 88 L69 52 Q67 38 60 28 L62 12 L56 12 Q50 24 44 12Z",
  },
  polo: {
    body: "M35 17 L21 23 L11 40 L23 46 L28 39 L28 86 L72 86 L72 39 L77 46 L89 40 L79 23 L65 17 Q50 27 35 17Z",
    lines: ["M42 21 L50 32 L58 21", "M50 32 L50 44"],
    dots: [
      [50, 37],
      [50, 42],
    ],
  },
  shirt: {
    body: "M35 15 L21 21 L9 72 L20 75 L28 44 L28 88 L72 88 L72 44 L80 75 L91 72 L79 21 L65 15 Q50 23 35 15Z",
    lines: ["M38 17 L46 28 L50 22 L54 28 L62 17", "M50 24 L50 88"],
    dots: [
      [52.5, 36],
      [52.5, 50],
      [52.5, 64],
      [52.5, 78],
    ],
  },
  blouse: {
    body: "M35 15 L21 21 L9 72 L20 75 L28 44 L28 88 L72 88 L72 44 L80 75 L91 72 L79 21 L65 15 Q50 23 35 15Z",
    lines: ["M40 17 Q50 32 60 17", "M28 52 Q50 58 72 52"],
  },
  longsleeve: {
    body: "M35 15 L21 21 L9 72 L20 75 L28 44 L28 88 L72 88 L72 44 L80 75 L91 72 L79 21 L65 15 Q50 23 35 15Z",
    lines: ["M40 16 Q50 24 60 16"],
  },
  sweater: {
    body: "M35 15 L21 21 L9 72 L20 75 L28 44 L28 88 L72 88 L72 44 L80 75 L91 72 L79 21 L65 15 Q50 23 35 15Z",
    lines: [
      "M39 16 Q50 26 61 16",
      "M28 82 L72 82",
      "M11 68 L21 71",
      "M89 68 L79 71",
    ],
  },
  turtleneck: {
    body: "M35 15 L21 21 L9 72 L20 75 L28 44 L28 88 L72 88 L72 44 L80 75 L91 72 L79 21 L65 15 Q50 23 35 15Z",
    parts: [{ d: "M40 6 L60 6 L61 17 Q50 22 39 17Z" }],
    lines: ["M41 10 L59 10", "M28 82 L72 82"],
  },
  cardigan: {
    body: "M35 15 L21 21 L9 72 L20 75 L28 44 L28 88 L72 88 L72 44 L80 75 L91 72 L79 21 L65 15 Q50 23 35 15Z",
    lines: ["M39 16 L50 50 L61 16", "M50 50 L50 88", "M28 82 L72 82"],
    dots: [
      [52.5, 58],
      [52.5, 68],
      [52.5, 78],
    ],
  },
  hoodie: {
    body: "M35 15 L21 21 L9 72 L20 75 L28 44 L28 88 L72 88 L72 44 L80 75 L91 72 L79 21 L65 15 Q50 23 35 15Z",
    parts: [{ d: "M36 16 Q34 2 50 2 Q66 2 64 16 Q50 26 36 16Z" }],
    lines: ["M44 24 L44 40", "M56 24 L56 40", "M36 62 L64 62 L60 76 L40 76Z"],
  },
  trousers: {
    body: "M29 8 L71 8 L75 94 L56 94 L50 34 L44 94 L25 94Z",
    lines: ["M29 15 L71 15", "M50 15 L50 30"],
  },
  joggers: {
    body: "M29 8 L71 8 L72 86 Q66 92 56 88 L50 34 L44 88 Q34 92 28 86Z",
    lines: ["M29 16 L71 16", "M30 84 L43 84", "M57 84 L70 84"],
  },
  shorts: {
    body: "M29 22 L71 22 L77 66 L55 68 L50 44 L45 68 L23 66Z",
    lines: ["M29 29 L71 29"],
  },
  skirt: {
    body: "M34 18 L66 18 L82 84 L18 84Z",
    lines: ["M34 25 L66 25", "M44 25 L38 84", "M56 25 L62 84"],
  },
  dress: {
    body: "M40 8 L44 20 Q39 30 38 40 L21 92 L79 92 L62 40 Q61 30 56 20 L60 8 L54 8 Q50 16 46 8Z",
    lines: ["M38 40 Q50 44 62 40"],
  },
  gown: {
    body: "M41 4 L44 18 Q39 30 39 44 L14 97 L86 97 L61 44 Q61 30 56 18 L59 4 L54 4 Q50 12 46 4Z",
    lines: ["M39 44 Q50 48 61 44"],
  },
  jumpsuit: {
    body: "M38 6 L40 20 Q34 30 32 44 L28 94 L47 94 L50 56 L53 94 L72 94 L68 44 Q66 30 60 20 L62 6 L56 6 Q50 14 44 6Z",
    lines: ["M32 46 L68 46"],
  },
  blazer: {
    body: "M34 12 L19 18 L7 78 L19 81 L26 46 L26 92 L74 92 L74 46 L81 81 L93 78 L81 18 L66 12 L50 20Z",
    lines: [
      "M34 12 L44 50 L50 58 L56 50 L66 12",
      "M50 20 L44 50",
      "M50 20 L56 50",
      "M32 70 L42 70",
    ],
    dots: [
      [50, 66],
      [50, 76],
    ],
  },
  jacket: {
    body: "M34 12 L19 18 L7 78 L19 81 L26 46 L26 92 L74 92 L74 46 L81 81 L93 78 L81 18 L66 12 L50 20Z",
    lines: [
      "M38 13 L50 22 L62 13",
      "M50 22 L50 92",
      "M32 60 L42 60",
      "M58 60 L68 60",
    ],
  },
  coat: {
    body: "M34 8 L19 14 L8 80 L19 83 L26 46 L24 97 L76 97 L74 46 L81 83 L92 80 L81 14 L66 8 L50 16Z",
    lines: ["M34 8 L45 46 L50 52 L55 46 L66 8", "M32 70 L40 70"],
    dots: [
      [45, 60],
      [55, 60],
      [45, 74],
      [55, 74],
    ],
  },
  puffer: {
    body: "M34 12 L19 18 L7 78 L19 81 L26 46 L26 92 L74 92 L74 46 L81 81 L93 78 L81 18 L66 12 L50 20Z",
    lines: [
      "M50 20 L50 92",
      "M26 34 L74 34",
      "M26 50 L74 50",
      "M26 66 L74 66",
      "M26 80 L74 80",
      "M16 46 L23 48",
      "M84 46 L77 48",
    ],
  },
  parka: {
    body: "M34 8 L19 14 L8 80 L19 83 L26 46 L24 97 L76 97 L74 46 L81 83 L92 80 L81 14 L66 8 L50 16Z",
    parts: [{ d: "M36 12 Q34 -2 50 -1 Q66 -2 64 12 Q50 22 36 12Z" }],
    lines: [
      "M50 18 L50 97",
      "M30 58 L42 58 L42 68 L30 68Z",
      "M58 58 L70 58 L70 68 L58 68Z",
    ],
  },
  sneaker: {
    body: "M8 60 Q10 46 24 44 L38 42 Q50 52 66 52 L84 54 Q93 56 93 66 L93 70 L8 70Z",
    parts: [
      {
        d: "M8 70 L93 70 L93 76 Q93 79 89 79 L11 79 Q8 79 8 75Z",
        fill: "paper",
      },
    ],
    lines: ["M30 50 L34 46", "M36 53 L40 48", "M42 55 L46 50"],
  },
  loafer: {
    body: "M8 64 Q10 52 26 52 L58 54 Q80 54 92 64 L92 72 L8 72Z",
    parts: [{ d: "M8 72 L92 72 L92 77 L8 77Z" }],
    lines: ["M34 56 Q46 62 58 56"],
  },
  oxford: {
    body: "M8 64 Q10 50 26 50 L56 52 Q80 52 92 64 L92 72 L8 72Z",
    parts: [{ d: "M8 72 L92 72 L92 76 L8 76Z" }],
    lines: ["M36 54 L48 60", "M48 54 L36 60", "M58 54 Q70 56 76 62"],
  },
  flat: {
    body: "M10 64 Q14 56 28 56 L60 58 Q80 58 90 64 L90 70 L10 70Z",
    lines: ["M40 58 Q52 62 62 58"],
  },
  boot: {
    body: "M28 14 L52 14 L54 52 Q72 52 88 60 L90 72 L26 72Z",
    parts: [{ d: "M26 72 L90 72 L90 78 L26 78Z" }],
    lines: ["M30 22 L50 22", "M40 14 L40 52"],
  },
  heel: {
    body: "M12 66 Q28 48 50 54 L78 50 Q88 50 88 57 L80 59 L78 78 L73 78 L71 62 L30 68 Q18 71 12 66Z",
  },
  sandal: {
    body: "M8 68 Q10 62 22 62 L80 62 Q92 62 92 68 L92 72 L8 72Z",
    lines: ["M30 62 Q38 46 50 62", "M56 62 Q64 50 72 62"],
  },
  bag: {
    body: "M20 38 L80 38 L86 88 L14 88Z",
    parts: [
      {
        d: "M34 38 Q34 14 50 14 Q66 14 66 38 L60 38 Q60 20 50 20 Q40 20 40 38Z",
      },
    ],
    lines: ["M20 50 L80 50"],
  },
  backpack: {
    body: "M26 22 Q26 12 36 12 L64 12 Q74 12 74 22 L76 90 L24 90Z",
    parts: [{ d: "M42 12 Q42 4 50 4 Q58 4 58 12Z", fill: "none" }],
    lines: ["M26 38 Q50 46 74 38", "M34 60 L66 60 L66 82 L34 82Z"],
  },
  tote: {
    body: "M18 36 L82 36 L78 90 L22 90Z",
    parts: [
      { d: "M32 36 Q32 12 42 12 Q48 12 48 36", fill: "none" },
      { d: "M52 36 Q52 12 58 12 Q68 12 68 36", fill: "none" },
    ],
  },
  belt: {
    body: "M4 44 L96 44 L96 56 L4 56Z",
    parts: [
      {
        d: "M62 40 H72 Q74 40 74 42 V58 Q74 60 72 60 H62 Q60 60 60 58 V42 Q60 40 62 40Z",
        fill: "paper",
        over: true,
      },
    ],
    dots: [
      [30, 50],
      [38, 50],
      [46, 50],
    ],
  },
  scarf: {
    body: "M30 10 L70 10 L70 28 L60 28 L66 92 L50 92 L46 30 L42 60 L28 60 L30 28Z",
    lines: ["M50 88 L50 96", "M58 88 L58 96"],
  },
  hat: {
    body: "M34 56 Q34 24 50 24 Q66 24 66 56Z",
    parts: [{ d: "M8 58 A42 10 0 1 0 92 58 A42 10 0 1 0 8 58Z" }],
    lines: ["M34 50 L66 50"],
  },
  cap: {
    body: "M24 60 Q24 30 50 30 Q76 30 76 60Z",
    parts: [{ d: "M64 58 Q84 56 94 64 L70 66Z" }],
    lines: ["M50 30 L50 60"],
    dots: [[50, 30]],
  },
  beanie: {
    body: "M24 70 Q24 30 50 28 Q76 30 76 70Z",
    parts: [
      { d: "M42 24 A8 8 0 1 0 58 24 A8 8 0 1 0 42 24Z" },
      { d: "M22 66 L78 66 L78 80 L22 80Z", over: true },
    ],
    lines: [
      "M30 66 L30 80",
      "M40 66 L40 80",
      "M50 66 L50 80",
      "M60 66 L60 80",
      "M70 66 L70 80",
    ],
  },
  tie: {
    body: "M44 12 L56 12 L54 22 L62 76 L50 90 L38 76 L46 22Z",
    lines: ["M46 22 L54 22"],
  },
  watch: {
    body: "M42 6 L58 6 L58 94 L42 94Z",
    parts: [
      {
        d: "M33 50 A17 17 0 1 0 67 50 A17 17 0 1 0 33 50Z",
        fill: "paper",
        over: true,
      },
    ],
    lines: ["M50 50 L50 40", "M50 50 L57 54"],
  },
  sunglasses: {
    body: "M8 42 L44 42 Q44 66 26 66 Q8 66 8 42Z M56 42 L92 42 Q92 66 74 66 Q56 66 56 42Z",
    lines: ["M44 46 Q50 40 56 46"],
  },
  jewellery: {
    body: "M50 76 L58 88 L50 96 L42 88Z",
    parts: [{ d: "M20 14 Q50 84 80 14", fill: "none" }],
  },
  gloves: {
    body: "M30 92 L30 50 L24 34 Q22 28 28 28 L34 40 L34 18 Q34 12 39 12 Q43 12 43 18 L43 36 L45 12 Q46 6 50 6 Q55 6 54 12 L52 36 L56 16 Q58 10 62 12 Q66 14 64 20 L60 40 L66 28 Q70 24 72 30 L64 56 L64 92Z",
    lines: ["M30 82 L64 82"],
  },
  swim: {
    body: "M24 30 L76 30 L74 50 Q62 54 56 70 L44 70 Q38 54 26 50Z",
    lines: ["M24 36 L76 36"],
  },

  // Ours: what the figure does not draw.
  bra: {
    body: "M28 8 L32 8 L36 34 Q44 38 50 50 Q56 38 64 34 L68 8 L72 8 L74 34 L88 44 L88 58 Q68 72 50 60 Q32 72 12 58 L12 44 L26 34Z",
    lines: ["M50 50 L50 60"],
  },
  briefs: {
    body: "M16 26 L84 26 L82 44 Q62 50 58 78 L42 78 Q38 50 18 44Z",
    lines: ["M17 33 L83 33"],
  },
  boxers: {
    body: "M24 20 L76 20 L80 72 L54 74 L50 50 L46 74 L20 72Z",
    lines: ["M24 28 L76 28", "M50 28 L50 44"],
  },
  socks: {
    body: "M30 8 L56 8 L56 50 Q57 56 64 60 L82 68 Q92 74 88 84 Q84 92 72 90 L44 88 Q30 88 30 72Z",
    lines: ["M30 18 L56 18", "M31 66 Q42 64 46 76"],
  },
  tights: {
    body: "M30 6 L70 6 L72 40 L66 86 L74 94 L58 94 L52 40 L50 30 L48 40 L42 94 L26 94 L34 86 L28 40Z",
    lines: ["M30 13 L70 13"],
  },
  leggings: {
    body: "M30 6 L70 6 L72 40 L64 94 L54 94 L50 34 L46 94 L36 94 L28 40Z",
    lines: ["M30 13 L70 13"],
  },
  bodysuit: {
    body: "M36 8 L42 8 Q50 20 58 8 L64 8 L66 30 Q72 40 70 56 L68 66 Q60 72 56 92 L44 92 Q40 72 32 66 L30 56 Q28 40 34 30Z",
  },
  swimsuit: {
    body: "M34 6 L38 6 Q42 26 50 26 Q58 26 62 6 L66 6 L68 32 Q74 44 70 60 Q60 68 56 92 L44 92 Q40 68 30 60 Q26 44 32 32Z",
  },
  pajamas: {
    body: "M35 15 L21 21 L9 72 L20 75 L28 44 L28 88 L72 88 L72 44 L80 75 L91 72 L79 21 L65 15 Q50 23 35 15Z",
    lines: [
      "M38 17 L46 30 L50 24 L54 30 L62 17",
      "M50 26 L50 88",
      "M56 44 L66 44 L66 54 L56 54Z",
    ],
    dots: [
      [52.5, 40],
      [52.5, 56],
      [52.5, 72],
    ],
  },
  vest: {
    body: "M36 12 L28 20 L28 88 L72 88 L72 20 L64 12 L50 34Z",
    lines: ["M50 34 L50 88"],
  },
  glasses: {
    body: "M8 42 L44 42 Q44 66 26 66 Q8 66 8 42Z M56 42 L92 42 Q92 66 74 66 Q56 66 56 42Z",
    paper: true,
    lines: ["M44 46 Q50 40 56 46"],
  },
} satisfies Record<string, GarmentDrawing>;

export type GarmentShape = keyof typeof SHAPES;

export const GARMENT_SHAPES: Record<GarmentShape, GarmentDrawing> = SHAPES;

export const GARMENT_SHAPE_VALUES = Object.keys(SHAPES) as GarmentShape[];

// A garment word inside the name of something that is not a garment: a "watch
// charger", a "hair tie", a "sleeping bag".
const NOT_A_GARMENT =
  /\b(chargers?|cables?|cases?|hangers?|polish|shine|laces|liners?|cream|wipes|detergent|iron|steamer|dryer|spray|tape|rack|organi[sz]er|hair ties?|(shower|lens|bottle) caps?|(shoe|garment|laundry|toiletry|makeup|wash|dry|sleeping|trash|zip) bags?)\b/;

// Checked top to bottom, so the more specific names come first: "dress socks"
// are socks before "dress" could make them a dress, and "swim trunks" are
// shorts before "trunks" could make them underwear.
const NAMES: [RegExp, GarmentShape][] = [
  [/\b(swim (trunks|shorts)|board ?shorts)\b/, "shorts"],
  [/\b(bikinis?|swim briefs?)\b/, "swim"],
  [/\b(swimsuits?|swimwear|swimming costumes?|bathing suits?)\b/, "swimsuit"],
  [/\b(bras?|bralettes?)\b/, "bra"],
  [/\bsocks?\b/, "socks"],
  [/\b(tights|pantyhose|stockings?|hosiery|nylons)\b/, "tights"],
  [/\b(shapewear|bodysuits?|body shapers?|leotards?|corsets?)\b/, "bodysuit"],
  [
    /\b(long underwear|long johns|thermal (bottoms?|leggings|pants|underwear))\b/,
    "leggings",
  ],
  [/\b(boxers?|boxer briefs?|trunks)\b/, "boxers"],
  [
    /\b(underwear|undies|underpants|briefs?|panty|panties|knickers|thongs?)\b/,
    "briefs",
  ],
  [/\b(robes?|bathrobes?|dressing gowns?)\b/, "coat"],
  [/\b(nightgowns?|nighties?|nightdress(es)?)\b/, "dress"],
  [/\b(pajamas?|pyjamas?|pjs?|sleepwear|nightshirts?)\b/, "pajamas"],

  [/\bboot(s|ies?)?\b/, "boot"],
  [
    /\b((running|tennis|walking|athletic|gym|comfy|water|hiking) shoes?|sneakers?|trainers?)\b/,
    "sneaker",
  ],
  [/\b(loafers?|moccasins?|boat shoes?|mules?|clogs?)\b/, "loafer"],
  [/\b(oxfords|(oxford|dress) shoes?|brogues?)\b/, "oxford"],
  [/\b(ballet flats?|flats|slippers?)\b/, "flat"],
  [/\b(heels|high heels?|pumps|stilettos?|wedges|evening shoes?)\b/, "heel"],
  [/\b(sandals?|flip[- ]flops?|slides?)\b/, "sandal"],
  [/\bshoes?\b/, "sneaker"],

  [/\b(backpacks?|rucksacks?|daypacks?)\b/, "backpack"],
  [/\btotes?\b/, "tote"],
  [
    /\b(purses?|handbags?|clutch(es)?|crossbody|fanny packs?|(shoulder|day|beach|belt|formal) bags?)\b/,
    "bag",
  ],

  [/\b(sunglasses|shades)\b/, "sunglasses"],
  [/\b(glasses|spectacles|readers)\b/, "glasses"],
  [/\b(gloves?|mittens?)\b/, "gloves"],
  [/\b(beanies?|toques?|(knit|winter|wool) hats?)\b/, "beanie"],
  [/\bcaps?\b/, "cap"],
  [/\bhats?\b/, "hat"],
  [/\b(scar(f|ves)|shawls?|pashminas?|bandanas?|neck gaiters?)\b/, "scarf"],
  [/\bties?\b(?!-)/, "tie"],
  [/\bbelts?\b/, "belt"],
  [/\bwatch(es)?\b/, "watch"],
  [
    /\b(necklaces?|jewel(le)?ry|earrings?|bracelets?|bangles?|pendants?)\b/,
    "jewellery",
  ],

  [/\bdress shirts?\b/, "shirt"],
  [/\bdress (pants|trousers|slacks)\b/, "trousers"],
  [
    /\b(jumpsuits?|rompers?|playsuits?|overalls|dungarees|onesies?)\b/,
    "jumpsuit",
  ],
  [/\bgowns?\b/, "gown"],
  [/\b(dress(es)?|sundress(es)?|cover[- ]?ups?|kaftans?)\b/, "dress"],

  [
    /\b(parkas?|anoraks?|(ski|snow) jackets?|winter (coats?|jackets?))\b/,
    "parka",
  ],
  [/\b(puffers?|down (jackets?|coats?)|quilted jackets?)\b/, "puffer"],
  [/\b(blazers?|sport coats?|suit jackets?|suits?)\b/, "blazer"],
  [/\b(coats?|overcoats?|peacoats?|trench(es)?)\b/, "coat"],
  [/\b(vests?|gilets?|waistcoats?)\b/, "vest"],
  [
    /\b(jackets?|windbreakers?|raincoats?|shackets?|shells?|ponchos?)\b/,
    "jacket",
  ],
  [/\bcardigans?\b/, "cardigan"],
  [/\b(hoodies?|sweatshirts?|zip[- ]ups?)\b/, "hoodie"],

  [/\b(turtlenecks?|(mock|roll)[- ]?necks?)\b/, "turtleneck"],
  [
    /\b(sweaters?|jumpers?|pullovers?|fleeces?|crewnecks?|mid[- ]?layers?)\b/,
    "sweater",
  ],
  [/\b(base[- ]?layers?|thermals?|long[- ]sleeves?|henleys?)\b/, "longsleeve"],
  [/\bpolos?\b/, "polo"],
  [
    /\b(tanks?|camisoles?|camis?|undershirts?|singlets?|(crop|tube) tops?)\b/,
    "tank",
  ],
  [
    /\b(t-?shirts?|tees?|(workout|gym|running|athletic|moisture[- ]wicking) (shirts?|tops?))\b/,
    "tshirt",
  ],
  [/\bblouses?\b/, "blouse"],
  [/\b(shirts?|button[- ](downs?|ups?)|flannels?)\b/, "shirt"],
  [/\btops?\b/, "tshirt"],

  [/\b(joggers?|sweatpants|sweats|track ?pants)\b/, "joggers"],
  [/\b(leggings|jeggings|yoga pants)\b/, "leggings"],
  [/\b(shorts|jorts|skorts?)\b/, "shorts"],
  [/\bskirts?\b/, "skirt"],
  [
    /\b(pants|trousers|jeans|chinos|slacks|khakis|cords|corduroys)\b/,
    "trousers",
  ],
];

/** The drawing that fits a piece's name, or null when it is not a garment we draw. */
export function garmentShapeFor(name: string): GarmentShape | null {
  const text = name.toLowerCase();
  if (NOT_A_GARMENT.test(text)) return null;
  return NAMES.find(([words]) => words.test(text))?.[1] ?? null;
}
