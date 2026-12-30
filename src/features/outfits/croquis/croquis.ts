/**
 * A fashion-sketch figure (a "croquis") that dresses itself from plain words.
 *
 * `lookFor` reads a piece's cut, length, fit, colour and print from its name.
 * `drawFigure` turns those looks into layered SVG paths, back to front.
 * Pure functions: no React, no DOM, nothing to install.
 */

import { brandIn } from "./brands";
import {
  type AccessoryStyle,
  bow,
  EXTRAS,
  extraFor,
  HIDES_HAIR,
  isClear,
  ON_THE_CROWN,
  type Turn,
  traced,
} from "./extras";
import { FRAMES, frameOut } from "./frames";
import { shaggy } from "./fur";
import {
  arm,
  at,
  BODY_HALF,
  both,
  CX,
  circle,
  corner,
  flip,
  LEG_HALF,
  LEG_X,
  LEG_YS,
  legRib,
  lerp,
  type Pt,
  paint,
  path,
  type Rib,
  round,
  seam,
  sym,
  tube,
} from "./geometry";
import {
  type CoveringStyle,
  EXTRA_HAIR,
  type ExtraHairStyle,
  HEAD_COVERINGS,
} from "./hair-extra";
import { usualColor } from "./usual";

export const VIEW_BOX = "0 0 240 560";
/** The head alone, for a person's avatar. */
export const FACE_VIEW_BOX = "82 -8 76 76";

/** The same keys as SLOTS in garments.ts. */
export type CroquisSlot =
  | "beauty"
  | "layer"
  | "dress"
  | "top"
  | "bottom"
  | "under"
  | "shoes"
  | "bag"
  | "accessory"
  | "extra";

/** A printed or woven pattern. "animal" is leopard. */
export type Print =
  | "stripes"
  | "pinstripe"
  | "plaid"
  | "gingham"
  | "houndstooth"
  | "argyle"
  | "fairisle"
  | "dots"
  | "floral"
  | "animal"
  | "zebra"
  | "tiger"
  | "snake"
  | "cow"
  | "camo";

/** What a piece is made of, when that shows: drawn as a texture over the colour. */
export type Material =
  | "knit"
  | "cable"
  | "ribbed"
  | "wool"
  | "fuzzy"
  | "fur"
  | "denim"
  | "leather"
  | "satin"
  | "velvet"
  | "lace"
  | "sequin"
  | "quilted"
  | "corduroy"
  | "tweed"
  | "net"
  | "sheer";

/** One painted path. Shapes are listed back to front. */
export type Shape = {
  d: string;
  /** Fill colour. Left out for a bare line. */
  fill?: string;
  print?: Print;
  material?: Material;
  /** The colour was a guess, so draw it as an uncoloured pencil sketch. */
  sketch?: boolean;
  /** "ink" is the outline, "detail" a thinner seam or fold. Default "ink". */
  line?: "ink" | "detail" | "none";
  /** Line colour when it isn't ink, for straps and jewellery. */
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  /** Which of the looks passed to drawFigure this belongs to. Body parts have none. */
  piece?: number;
  /** It lies on black cloth, where ink alone would not be seen. */
  onBlack?: boolean;
};

export type Neck =
  | "crew"
  | "scoop"
  | "v"
  | "turtle"
  | "cowl"
  | "boat"
  | "collar"
  | "square"
  | "sweetheart"
  | "straps"
  | "halter"
  | "offshoulder"
  | "oneshoulder"
  | "strapless";
export type Sleeve = "none" | "short" | "elbow" | "long";
export type Fit = "fitted" | "regular" | "relaxed" | "oversized";
export type Leg = "skinny" | "straight" | "wide" | "flare" | "jogger";
export type SkirtLength = "micro" | "mini" | "knee" | "midi" | "maxi";
export type SkirtShape =
  | "pencil"
  | "bodycon"
  | "bandage"
  | "aline"
  | "pleated"
  | "wrap";
/**
 * How a front fastens, when it shows. A placket is the few buttons of a polo
 * or henley, a half zip the short zip of a quarter-zip.
 */
export type Closure =
  | "none"
  | "buttons"
  | "placket"
  | "double"
  | "zip"
  | "halfzip";
/** What trousers and shorts have on them. */
export type Finish = "none" | "tailored" | "cargo" | "sport" | "raw";
export type PantLength =
  | "micro"
  | "short"
  | "mid"
  | "bermuda"
  | "capri"
  | "cropped"
  | "full";
/** How far up the leg hosiery comes. */
export type HoseHeight = "ankle" | "crew" | "knee" | "thigh" | "waist";
export type ShoeStyle =
  | "sneakers"
  | "hightops"
  | "flats"
  | "loafers"
  | "maryjanes"
  | "mules"
  | "slippers"
  | "sandals"
  | "strappy"
  | "heels"
  | "kitten"
  | "block"
  | "slingbacks"
  | "platforms"
  | "wedges"
  | "flipflops"
  | "oxfords"
  | "ankle"
  | "chelsea"
  | "chunky"
  | "cowboy"
  | "snow"
  | "rain"
  | "ski"
  | "skates"
  | "knee"
  | "otk";
export type BagStyle =
  | "crossbody"
  | "shoulder"
  | "tote"
  | "bucket"
  | "tophandle"
  | "mini"
  | "clutch"
  | "beltbag"
  | "backpack"
  | "duffel";

export type Paint = {
  color: string;
  colorKnown: boolean;
  print?: Print;
  material?: Material;
};

export type Cut =
  | {
      draw: "top";
      neck: Neck;
      sleeve: Sleeve;
      fit: Fit;
      length: "crop" | "waist" | "hip" | "long";
      knit: boolean;
      hood: boolean;
      closure: Closure;
      /** A corset or bustier: stiff seams and a pointed hem. */
      boned?: boolean;
      /** Tied in a bow at the neck. */
      bow?: boolean;
      /** A white collar and cuffs, as on a banker's shirt. */
      contrast?: boolean;
      /** Goes on down between the legs: a bodysuit or a leotard. */
      body?: boolean;
    }
  | {
      draw: "pants";
      leg: Leg;
      length: PantLength;
      denim: boolean;
      finish: Finish;
    }
  | {
      draw: "skirt";
      shape: SkirtShape;
      length: SkirtLength;
    }
  | {
      draw: "dress";
      neck: Neck;
      sleeve: Sleeve;
      fit: Fit;
      shape: Exclude<SkirtShape, "pleated">;
      length: SkirtLength;
      knit: boolean;
      boned?: boolean;
      bow?: boolean;
    }
  | {
      draw: "jumpsuit";
      neck: Neck;
      sleeve: Sleeve;
      leg: Leg;
      length: "short" | "full";
    }
  | {
      /** A top and what goes with it, bought as one: pajamas, a knit set. */
      draw: "set";
      neck: Neck;
      sleeve: Sleeve;
      fit: Fit;
      bottom: "trousers" | "shorts" | "skirt";
      leg: Leg;
      buttons: boolean;
    }
  | {
      draw: "swim";
      style: "onepiece" | "bikini" | "top" | "bottoms";
      neck: Neck;
      rise: "low" | "high";
    }
  | {
      draw: "outer";
      style:
        | "jacket"
        | "blazer"
        | "coat"
        | "puffer"
        | "cardigan"
        | "waistcoat"
        | "cape";
      sleeves: boolean;
      length: "crop" | "hip" | "thigh" | "knee" | "long";
      hood: boolean;
      belted: boolean;
      /** Done up. Outerwear is drawn open unless its name says otherwise. */
      closed: boolean;
      /** Left out, the style decides: a cardigan has buttons, a blazer one row. */
      closure?: Closure;
      /** Fur round the hood, or at the collar and cuffs. */
      trim?: boolean;
    }
  | { draw: "shoes"; style: ShoeStyle }
  | { draw: "bag"; style: BagStyle }
  | { draw: "tights"; height: HoseHeight }
  | { draw: "socks"; height: HoseHeight }
  | { draw: "bra"; straps: boolean }
  | { draw: "briefs"; rise: "low" | "high" | "boxer" }
  | { draw: "garter" }
  | { draw: "shapewear"; style: "bodysuit" | "shorts" }
  | {
      draw: "accessory";
      style: AccessoryStyle;
      /** Glasses to see with: the frame, and clear glass in it. */
      clear?: boolean;
    };

/** How one piece is drawn: its paint plus its cut. */
export type Look = Paint &
  Cut & {
    name: string;
    /** The name it is drawn from, when its own says nothing: see `Changes`. */
    as?: string;
    /** A brand found in the name. Shown as words only: never drawn, no logos. */
    brand?: string;
    /** Worn underneath. A bra, underwear and shapewear show only in the under layer. */
    under?: boolean;
  };

export type Hair = {
  style:
    | "long"
    | "bob"
    | "bun"
    | "ponytail"
    | "braids"
    | "curly"
    | "short"
    | ExtraHairStyle;
  color: string;
};

export type Build = "slim" | "regular" | "curvy" | "full" | keyof typeof FRAMES;

/** What a person looks like. Kept with the person, used on every outfit. */
export type Avatar = { skin?: string; build?: Build; hair?: Hair };

export type FigureOptions = {
  skin?: string;
  build?: Build;
  hair?: Hair;
  /** Lip colour, when the styling note mentions one. */
  lips?: string;
  /**
   * "under" shows only what is worn underneath, for dressing that layer.
   * The default, "outfit", leaves a bra, underwear and shapewear out.
   */
  layer?: "outfit" | "under";
};

/** The hairstyles the figure can wear, for an avatar picker. */
export const HAIR_STYLES: Hair["style"][] = [
  "long",
  "wavy",
  "fringe",
  "lob",
  "bob",
  "short",
  "pixie",
  "curly",
  "afro",
  "locs",
  "ponytail",
  "half-up",
  "braids",
  "side-braid",
  "bun",
  "low-bun",
  "top-knot",
  "space-buns",
];
const extraHair = (style: Hair["style"]) =>
  style in EXTRA_HAIR ? EXTRA_HAIR[style as ExtraHairStyle] : undefined;
/** A hairstyle's name, as a picker shows it. */
export const hairName = (style: Hair["style"]) =>
  extraHair(style)?.label ?? style[0].toUpperCase() + style.slice(1);
/** Natural hair colours, dark to light, for an avatar picker. */
export const HAIR_TONES = [
  "#221d1c",
  "#4a3024",
  "#a8502e",
  "#dcbd7c",
  "#ece0c4",
  "#b9b6b2",
];
export const BUILDS_OFFERED: Build[] = [
  "slim",
  "regular",
  "curvy",
  "full",
  "straight",
  "broad",
  "sturdy",
];

export const SKIN_TONES = [
  "#f6e3d4",
  "#ecc9a9",
  "#d6a67c",
  "#ad7650",
  "#7c5034",
  "#4f3324",
];

const INK_PAPER = "#f7f1e6";

/** Whether skin is too deep for dark ink to show on it. */
function isDeep(skin: string): boolean {
  const channel = (start: number) =>
    Number.parseInt(skin.slice(start, start + 2), 16);
  return 0.299 * channel(1) + 0.587 * channel(3) + 0.114 * channel(5) < 95;
}

// ---------------------------------------------------------------------------
// Reading a piece's name
// ---------------------------------------------------------------------------

// First match wins, so the specific shades sit above the plain ones.
export const COLORS: [RegExp, string][] = (
  [
    ["off[- ]?white|ivory|cream|ecru|oatmeal|bone|eggshell", "#efe5d0"],
    ["white", "#fbf9f3"],
    ["charcoal|slate|graphite", "#4a4847"],
    ["black|noir|onyx", "#27221f"],
    ["silver|metallic", "#c5c7ca"],
    ["gr[ae]y|heather|pewter", "#9d9a97"],
    ["light blue|baby blue|sky blue|powder blue|pale blue|ice blue", "#a8c6e2"],
    ["navy|midnight", "#232f4c"],
    ["cobalt|royal blue|electric blue", "#2e55b1"],
    ["teal|turquoise|aqua", "#2e8e8c"],
    ["denim|indigo|chambray", "#55769e"],
    ["blue", "#4a78b5"],
    ["forest|hunter|emerald|dark green|pine|evergreen", "#1f5a41"],
    ["sage|mint|seafoam|pistachio", "#a9c3a5"],
    ["olive|army|khaki green|moss", "#6d6f3f"],
    ["green", "#4d8a57"],
    ["burgundy|maroon|wine|oxblood|merlot|cranberry", "#6c1f2d"],
    ["hot pink|fuchsia|magenta", "#d83a8e"],
    ["blush|rose|dusty pink|light pink|baby pink|pale pink|mauve", "#e4b6b5"],
    ["pink", "#e58fa9"],
    ["red|scarlet|cherry|crimson", "#bf2b2b"],
    ["rust|terracotta|burnt orange|copper", "#b0532c"],
    ["coral|peach|salmon|apricot", "#f0977e"],
    ["orange|tangerine", "#e0822f"],
    ["mustard|ochre|marigold", "#c99a2b"],
    ["yellow|butter|lemon", "#efd66a"],
    ["gold", "#c9a24d"],
    ["lavender|lilac|periwinkle", "#b9a6d9"],
    ["purple|plum|violet|eggplant|aubergine", "#5e3a78"],
    ["camel|tan|caramel|cognac|toffee", "#b98a55"],
    ["chocolate|espresso|dark brown|mahogany", "#4a3024"],
    ["brown|chestnut|mocha|walnut", "#7a5236"],
    ["beige|khaki|sand|taupe|stone|nude|neutral|champagne", "#d3c2a4"],
    ["leopard|cheetah", "#c99c5c"],
    ["pearl", "#f3eee6"],
  ] as const
).map(([words, hex]) => [new RegExp(`\\b(${words})\\b`), hex]);

// "Teddy" is a fluffy cloth in a coat, and lingerie on its own.
const TEDDY_CLOTH =
  "teddy(?=.*(?:coat|jacket|bear|fleece|vest|hoodie|sweatshirt|pullover))";

// What a piece usually looks like when no colour is named.
const USUAL_COLORS: [RegExp, string][] = [
  [/tuxedo shirt|undershirt|\brobe\b/, "#fbf9f3"],
  [/nightgown|nightie|night ?(shirt|dress)/, "#a8c6e2"],
  [/kilt/, "#1f5a41"],
  [/dark[- ]wash/, "#34496b"],
  [/light[- ]wash/, "#93aecb"],
  [/jean|denim|jorts/, "#55769e"],
  [/leather|moto|biker/, "#2b2522"],
  [/trench/, "#c9b38c"],
  [
    /gold|hoop|necklace|pendant|bracelet|bangle|earring|\bstuds?\b|jewel/,
    "#c9a24d",
  ],
  [/sunglasses|shades/, "#27221f"],
  [/zebra|\bcow\b|dalmatian/, "#fbf9f3"],
  [/tiger/, "#e0822f"],
  [/snake|python|croc/, "#d3c2a4"],
  [/camo/, "#6d6f3f"],
  [/tights|stocking|fishnet|thigh[- ]high|hold[- ]?ups/, "#27221f"],
  [/banker/, "#8fb3da"],
  [/tuxedo|dinner jacket/, "#27221f"],
  [/tiara/, "#c5c7ca"],
  [/crown|anklet|\brings?\b|brooch|cuff ?link|aviator/, "#c9a24d"],
  [/pearl/, "#f3eee6"],
  [new RegExp(`\\bfur\\b|shearling|sherpa|${TEDDY_CLOTH}`), "#b98a55"],
  [
    /\bbras?\b|bralette|underwear|undies|pant(y|ies)|(?<!swim )briefs?(?!case)|thong|shapewear|spanx|garter/,
    "#e6c7b2",
  ],
  [/belt/, "#7a5236"],
];

const PRINTS: [RegExp, Print][] = [
  [/argyle/, "argyle"],
  [
    /fair[- ]?isle|icelandic|(nordic|norwegian|christmas|ski) (knit|sweater|jumper|cardigan)/,
    "fairisle",
  ],
  [/houndstooth|dogtooth/, "houndstooth"],
  [/gingham|checkerboard|checkered/, "gingham"],
  [
    /pin ?strip|banker|bengal|chalk[- ]?strip|ticking|vertical strip|strip.*(button|oxford|dress shirt|blouse|trousers|pants|\bsuit|blazer|waistcoat)/,
    "pinstripe",
  ],
  [/strip|breton|rugby/, "stripes"],
  [/plaid|tartan|flannel|check|buffalo|kilt/, "plaid"],
  [/polka|dot|spot/, "dots"],
  [/floral|flower|ditsy|botanical|hawaiian|tropical|hibiscus/, "floral"],
  [/zebra/, "zebra"],
  [/tiger/, "tiger"],
  [/snake|python|crocodile|croc[- ]embossed|reptile/, "snake"],
  [/\bcow\b|cow[- ]print|dalmatian/, "cow"],
  [/camo/, "camo"],
  [/leopard|cheetah|jaguar|animal/, "animal"],
];

// First match wins: what shows most sits first, so a "cable knit" is cable.
const MATERIALS: [RegExp, Material][] = [
  [/cable|fisherman|aran\b/, "cable"],
  [/\bribb?(ed)?\b|waffle|pointelle/, "ribbed"],
  [/sequin|sparkl|glitter|beaded|rhinestone|embellished/, "sequin"],
  [/\blace(?![- ]?up)|\blacy\b|crochet|eyelet/, "lace"],
  [/fishnet|\bnet\b/, "net"],
  [/sheer|mesh|chiffon|tulle|organza|see[- ]through/, "sheer"],
  // Trimmed or lined with it is not made of it: see `trimFor`.
  [
    /\bfur\b(?![- ]?(trim|lined|lining|hood|collar|cuffs?))|furry|\bmink\b|\bfox\b|rabbit|shaggy|mongolian/,
    "fur",
  ],
  [/velvet|velour/, "velvet"],
  [/satin|silk|charmeuse/, "satin"],
  [/corduroy|\bcords?\b/, "corduroy"],
  [/tweed|boucl[eé]|herringbone/, "tweed"],
  [/leather|pleather|vinyl|patent|latex|\bmoto\b|biker/, "leather"],
  [
    new RegExp(
      `sherpa|${TEDDY_CLOTH}|fleece(?![- ]lined)|fuzzy|shearling|mohair|angora|fluffy|plush`,
    ),
    "fuzzy",
  ],
  [/quilt|padded/, "quilted"],
  [/jean|denim|jorts|chambray/, "denim"],
  [
    /sweater|knit|cardigan|pullover|jumper|turtleneck|beanie|leg ?warmer/,
    "knit",
  ],
  [/cashmere|merino|wool|felt/, "wool"],
];

/**
 * The colour and print a name asks for, such as "navy striped". Give it the
 * name in lower case. `colorKnown` is false when no word gives a colour; the
 * kind of piece then does, in `usualColor`.
 */
export function paintFor(text: string): Paint {
  const print = PRINTS.find(([words]) => words.test(text))?.[1];
  // "Blue jeans" are denim, not bright blue.
  const denim = /jean|denim/.test(text) && !/black|white|gr[ae]y/.test(text);
  const named = denim
    ? undefined
    : COLORS.find(([words]) => words.test(text))?.[1];
  const usual = USUAL_COLORS.find(([words]) => words.test(text))?.[1];
  const color = named ?? usual;
  const material = MATERIALS.find(([words]) => words.test(text))?.[1];
  const paint = color
    ? { color, colorKnown: true }
    : { color: INK_PAPER, colorKnown: false };
  return {
    ...paint,
    ...(print ? { print } : {}),
    ...(material ? { material } : {}),
  };
}

function neckFor(text: string, fallback: Neck): Neck {
  if (/cowl|drape[- ]?neck/.test(text)) return "cowl";
  if (
    /turtle|mock[- ]?neck|roll[- ]?neck|funnel|high[- ]neck|(quarter|half|1\/4|1\/2)[- ]?zip/.test(
      text,
    )
  )
    return "turtle";
  if (/off[- ](the[- ])?shoulder|bardot|cold[- ]shoulder/.test(text))
    return "offshoulder";
  if (/(one|single)[- ]shoulder|asymmetric(al)?( neck| top| dress)/.test(text))
    return "oneshoulder";
  if (/halter/.test(text)) return "halter";
  if (/sweetheart|corset|bustier|balconette/.test(text)) return "sweetheart";
  if (/v[- ]?neck|wrap|plunge|surplice/.test(text)) return "v";
  if (/strapless|tube|bandeau/.test(text)) return "strapless";
  if (/cami|strappy|spaghetti|slip/.test(text)) return "straps";
  if (/square/.test(text)) return "square";
  if (/boat[- ]?neck|bateau|slash[- ]neck/.test(text)) return "boat";
  if (/scoop|tank|bodysuit|ballet/.test(text)) return "scoop";
  const tee = /\btee\b|t-?shirt|sweatshirt/.test(text);
  if (
    !tee &&
    /button|blouse|polo|oxford|flannel|\bshirt|rugby|chambray|guayabera|hawaiian/.test(
      text,
    ) &&
    !/bow|henley|undershirt/.test(text)
  )
    return "collar";
  if (/crew/.test(text)) return "crew";
  return fallback;
}

function sleeveFor(text: string, fallback: Sleeve): Sleeve {
  if (/rolled|pushed[- ]up/.test(text)) return "elbow";
  if (/long[- ]sleeve/.test(text)) return "long";
  if (/short[- ]sleeve|cap[- ]sleeve/.test(text)) return "short";
  if (/3\/4|three[- ]quarter|elbow/.test(text)) return "elbow";
  if (
    /sleeveless|(one|single)[- ]shoulder|tank|cami|halter|strapless|tube|bandeau|corset|bustier|strappy|spaghetti|slip|vest|shell|muscle/.test(
      text,
    )
  )
    return "none";
  if (
    /\btee\b|\bt-?shirt|undershirt|polo|hawaiian|guayabera|camp shirt/.test(
      text,
    )
  )
    return "short";
  if (
    /sweater|turtleneck|sweatshirt|hoodie|crewneck|blouse|shirt|henley|thermal|pullover|jumper|knit|flannel|tunic|bodysuit|base layer|\bzip|button[- ](up|down)|leotard|track|rugby/.test(
      text,
    )
  )
    return "long";
  return fallback;
}

function fitFor(text: string, fallback: Fit): Fit {
  if (/oversized?|boyfriend|slouchy|baggy|boxy/.test(text)) return "oversized";
  if (
    /fitted|bodysuit|leotard|tank|cami|rib|baby tee|tube|corset|bustier|thermal|base layer|bodycon|bandage|tight|slim|yoga|sports? bra|compression/.test(
      text,
    )
  )
    return "fitted";
  if (/hoodie|sweatshirt|crewneck|chunky|cable|fleece|loose|flowy/.test(text))
    return "relaxed";
  return fallback;
}

function legFor(text: string): Leg {
  if (/flare|bootcut|boot[- ]cut|\bbell/.test(text)) return "flare";
  if (/wide|palazzo|culotte|baggy|barrel|balloon|cargo|snow/.test(text))
    return "wide";
  if (
    /legging|skinny|jegging|yoga|tights|slim|bike|biker|cycling|spandex|compression|thermal|base layer|long johns/.test(
      text,
    )
  )
    return "skinny";
  if (/jogger|sweatpant|track|sweats|harem/.test(text)) return "jogger";
  return "straight";
}

function skirtLengthFor(text: string, fallback: SkirtLength): SkirtLength {
  if (/micro/.test(text)) return "micro";
  if (/mini|skort|tennis|short|little black|\blbd\b/.test(text)) return "mini";
  if (/midi|tea[- ]length/.test(text)) return "midi";
  if (/maxi|gown|floor|long(?![- ]sleeve)/.test(text)) return "maxi";
  if (/knee/.test(text)) return "knee";
  return fallback;
}

const SWIM_NECKS = new Set<Neck>([
  "scoop",
  "v",
  "square",
  "straps",
  "halter",
  "oneshoulder",
  "sweetheart",
  "strapless",
]);

function swimFor(
  text: string,
  style: Extract<Cut, { draw: "swim" }>["style"],
): Cut {
  const usual = style === "onepiece" ? "scoop" : "straps";
  const neck = neckFor(text, usual);
  return {
    draw: "swim",
    style,
    neck: SWIM_NECKS.has(neck) ? neck : usual,
    rise: /high[- ]?(waist|rise)|retro/.test(text) ? "high" : "low",
  };
}

const isKnit = (text: string) =>
  /sweater|knit|cardigan|cashmere|wool|cable|pullover|jumper|turtleneck|rib|sweatshirt|crewneck/.test(
    text,
  );

/** How a shirt or sweater opens at the front, when its name says. */
function topClosure(text: string): Closure {
  if (/(quarter|half|1\/4|1\/2)[- ]?zip/.test(text)) return "halfzip";
  if (/\bzip/.test(text)) return "zip";
  if (/polo|henley|rugby/.test(text)) return "placket";
  if (
    /button|blouse|oxford|flannel|dress shirt|tuxedo|banker|chambray|hawaiian|guayabera|camp shirt/.test(
      text,
    ) &&
    !/bow|wrap/.test(text)
  )
    return "buttons";
  return "none";
}
const TIED =
  /bow[- ]?(neck|blouse|top|dress|front|shirt)|pussy ?bow|tie[- ]?neck|neck tie|with (a )?bow/;

function topFor(text: string): Extract<Cut, { draw: "top" }> {
  const closure = topClosure(text);
  const sporty = /yoga|sport|running|workout|gym|athletic|compression/.test(
    text,
  );
  const guard = /rash ?guard/.test(text);
  const vest = /vest(?!.*(undervest))/.test(text);
  const tied = TIED.test(text);
  const fit = fitFor(
    text,
    guard || /turtleneck/.test(text) || (sporty && closure !== "none")
      ? "fitted"
      : "regular",
  );
  const boned = /corset|bustier|boned|boning|basque/.test(text);
  const length = /crop|knotted|bralette|bra top|sports? bra/.test(text)
    ? "crop"
    : boned && !/longline/.test(text)
      ? "crop"
      : /tunic|longline/.test(text)
        ? "long"
        : /untucked/.test(text) || vest || guard || closure === "halfzip"
          ? "hip"
          : /tuck/.test(text) || (fit === "fitted" && closure !== "zip")
            ? "waist"
            : "hip";
  const usual: Neck = vest
    ? "v"
    : guard || closure === "zip"
      ? "turtle"
      : /sports? bra|leotard/.test(text)
        ? "scoop"
        : "crew";
  const long = tied || guard || (closure !== "none" && closure !== "placket");
  const contrast = /banker|contrast collar|white collar/.test(text);
  return {
    draw: "top",
    neck: neckFor(text, usual),
    sleeve: /sports? bra/.test(text)
      ? "none"
      : sleeveFor(text, long ? "long" : "short"),
    fit: vest && fit === "fitted" ? "regular" : fit,
    length,
    knit: isKnit(text) || vest,
    hood: /hood/.test(text),
    closure,
    ...(boned ? { boned } : {}),
    ...(tied ? { bow: true } : {}),
    ...(contrast ? { contrast } : {}),
    ...(/bodysuit|leotard|body stocking/.test(text)
      ? { body: true, length: "waist" as const }
      : {}),
  };
}

function finishFor(text: string): Finish {
  if (/cargo|utility/.test(text)) return "cargo";
  if (/cut[- ]?offs?|raw|frayed|distressed|ripped/.test(text)) return "raw";
  if (
    /track|sweat|jogg|board|trunks|gym|running|athletic|drawstring|lounge|basketball/.test(
      text,
    )
  )
    return "sport";
  if (
    /tailored|pleat|dress pants|slacks|trousers|chino|suit|tuxedo|khakis/.test(
      text,
    )
  )
    return "tailored";
  return "none";
}

function shortsLength(text: string): PantLength {
  if (/micro|hot ?pants|short shorts|booty|dolphin/.test(text)) return "micro";
  if (/bermuda|long|jorts|knee/.test(text)) return "bermuda";
  if (
    /trunks|board|cargo|running|bike|biker|cycling|athletic|gym|basketball|chino|golf|walk|mid/.test(
      text,
    )
  )
    return "mid";
  return "short";
}

const noFinish = (text: string) =>
  /jean|denim/.test(text) && !/cargo|cut|raw|ripped|distress|fray/.test(text);

function cutFor(text: string, slot: CroquisSlot): Cut | null {
  switch (slot) {
    case "top": {
      if (/bikini|tankini|swim(?!.*(shirt|tee|guard))/.test(text))
        return swimFor(text, "top");
      return topFor(text);
    }
    case "bottom": {
      if (/bikini|tankini|swim (bottom|brief)/.test(text))
        return swimFor(text, "bottoms");
      if (/skirt|skort|sarong|kilt|tutu/.test(text))
        return {
          draw: "skirt",
          shape: /bandage/.test(text)
            ? "bandage"
            : /body[- ]?con|tight|stretch|tube/.test(text)
              ? "bodycon"
              : /pencil|fitted|slip|satin|bias|column/.test(text)
                ? "pencil"
                : /pleat|tennis|kilt/.test(text)
                  ? "pleated"
                  : /wrap|sarong/.test(text)
                    ? "wrap"
                    : "aline",
          length: skirtLengthFor(text, /tutu/.test(text) ? "mini" : "knee"),
        };
      if (/shorts|bermuda|jorts|trunks|hot ?pants|cut[- ]?offs/.test(text))
        return {
          draw: "pants",
          leg: /bike|biker|cycling|yoga|spandex|compression/.test(text)
            ? "skinny"
            : /wide|flowy|loose|board|basketball/.test(text)
              ? "wide"
              : "straight",
          length: shortsLength(text),
          denim: /jean|denim|jorts|cut[- ]?offs/.test(text),
          finish: noFinish(text) ? "none" : finishFor(text),
        };
      return {
        draw: "pants",
        leg: legFor(text),
        length: /capri|culotte/.test(text)
          ? "capri"
          : /crop|ankle|7\/8/.test(text)
            ? "cropped"
            : "full",
        denim: /jean|denim/.test(text),
        finish: noFinish(text) ? "none" : finishFor(text),
      };
    }
    case "dress": {
      if (
        /swim|bathing|bikini|tankini|monokini|one-piece(?!.*(ski|snow))/.test(
          text,
        ) &&
        !/cover-?up/.test(text)
      )
        return swimFor(
          text,
          /(?<!mono)kini|two[- ]piece/.test(text) ? "bikini" : "onepiece",
        );
      const straps = /overall|dungaree|\bbibs?\b/.test(text);
      if (/snow ?suit|\bski\b|wetsuit/.test(text) && !straps)
        return {
          draw: "jumpsuit",
          neck: "turtle",
          sleeve: "long",
          leg: /wetsuit/.test(text) ? "skinny" : "straight",
          length: "full",
        };
      if (straps || /jumpsuit|catsuit|onesie|romper|playsuit/.test(text))
        return {
          draw: "jumpsuit",
          neck: neckFor(text, straps ? "straps" : "scoop"),
          sleeve: sleeveFor(text, "none"),
          leg: /romper|playsuit/.test(text) ? "straight" : legFor(text),
          length: /romper|playsuit|short/.test(text) ? "short" : "full",
        };
      const night = /night(gown| ?gown|ie|dress| dress| ?shirt)/.test(text);
      const sleepy = /pajama|pyjama|\bpjs?\b|jammies|sleepwear/.test(text);
      if (
        sleepy ||
        (!night && /\bsets?\b|co-?ord|two[- ]piece|suit|tux|lounge/.test(text))
      ) {
        const shorts = /short(?![- ]sleeve)/.test(text);
        const sporty = /track|sweat|lounge|knit|jogg/.test(text);
        const neck = neckFor(
          text,
          sleepy || (/suit|tux/.test(text) && !sporty) ? "collar" : "crew",
        );
        return {
          draw: "set",
          neck,
          sleeve: sleeveFor(text, sleepy && shorts ? "short" : "long"),
          fit: fitFor(text, "regular"),
          bottom: /skirt/.test(text) ? "skirt" : shorts ? "shorts" : "trousers",
          leg: /track|sweat/.test(text) ? "jogger" : legFor(text),
          buttons: neck === "collar",
        };
      }
      if (night) {
        const shirt = /shirt/.test(text);
        return {
          draw: "dress",
          neck: neckFor(text, shirt ? "collar" : "straps"),
          sleeve: sleeveFor(text, shirt ? "long" : "none"),
          fit: "relaxed",
          shape: "aline",
          length: skirtLengthFor(
            text.replace(/gown/, ""),
            shirt ? "mini" : "midi",
          ),
          knit: false,
        };
      }
      if (/cover-?up|[ck]aftan/.test(text))
        return {
          draw: "dress",
          neck: neckFor(text, "v"),
          sleeve: sleeveFor(text, "elbow"),
          fit: "oversized",
          shape: "aline",
          length: skirtLengthFor(text, "mini"),
          knit: false,
        };
      if (/blazer|tuxedo/.test(text))
        return {
          draw: "dress",
          neck: neckFor(text, "v"),
          sleeve: sleeveFor(text, "long"),
          fit: "regular",
          shape: "pencil",
          length: skirtLengthFor(text, "mini"),
          knit: false,
        };
      const knit = isKnit(text);
      const boned = /corset|bustier|boned|boning/.test(text);
      return {
        draw: "dress",
        neck: neckFor(text, knit ? "crew" : "scoop"),
        sleeve: sleeveFor(text, knit ? "long" : "none"),
        fit: fitFor(text, knit ? "relaxed" : "fitted"),
        shape: /bandage/.test(text)
          ? "bandage"
          : /body[- ]?con|tight/.test(text)
            ? "bodycon"
            : knit || /sheath|pencil|fitted|slip|column|shift/.test(text)
              ? "pencil"
              : /wrap/.test(text)
                ? "wrap"
                : "aline",
        length: skirtLengthFor(text, knit ? "mini" : "knee"),
        knit,
        ...(boned ? { boned } : {}),
        ...(TIED.test(text) ? { bow: true } : {}),
      };
    }
    case "layer": {
      const length = (fallback: "crop" | "hip" | "thigh" | "knee" | "long") =>
        /crop|bolero|shrug/.test(text)
          ? "crop"
          : /\bshort\b|waist[- ]length/.test(text)
            ? "hip"
            : /maxi|duster|floor/.test(text)
              ? "long"
              : /long/.test(text)
                ? fallback === "knee"
                  ? "long"
                  : "knee"
                : fallback;
      const hood = /hood|parka|anorak|rain/.test(text);
      const closed =
        (/closed|buttoned|zipped|done up|fastened/.test(text) ||
          // What zips up over nothing much is worn zipped.
          (/\bzip/.test(text) && /hoodie|sweatshirt|track/.test(text))) &&
        !/un(buttoned|zipped)|\bopen\b/.test(text);
      const draped = /draped|over (the|her|his|my|their) shoulders/.test(text);
      // A hoodie or sweatshirt is pulled on over the head, not worn open.
      if (
        /hoodie|sweatshirt|pullover|(quarter|half|1\/4|1\/2)[- ]?zip/.test(
          text,
        ) &&
        !/(?<!(quarter|half|1\/4|1\/2)[- ]?)\bzip|\bopen\b/.test(text)
      )
        return {
          ...topFor(text),
          sleeve: sleeveFor(text, "long"),
          fit: fitFor(text, "relaxed"),
          length: /crop/.test(text) ? "crop" : "hip",
          hood,
        };
      // A sweater vest is a sleeveless sweater, pulled on over a shirt.
      if (/(sweater|knit(ted)?|argyle|cable[- ]?knit|cricket) vest/.test(text))
        return topFor(text);
      if (/waistcoat|(suit|dress|tuxedo|tweed|formal) vest/.test(text))
        return {
          draw: "outer",
          style: "waistcoat",
          sleeves: false,
          length: "hip",
          hood: false,
          belted: false,
          closed: true,
        };
      if (/cardigan|shrug/.test(text))
        return {
          draw: "outer",
          style: "cardigan",
          sleeves: !draped,
          length: length("hip"),
          hood,
          belted: /wrap|belted|tie[- ]front/.test(text),
          closed,
        };
      if (/kimono/.test(text) && !/robe/.test(text))
        return {
          draw: "outer",
          style: "cardigan",
          sleeves: !draped,
          length: length("thigh"),
          hood: false,
          belted: /belted|tie/.test(text),
          closed,
          closure: "none",
        };
      if (/poncho|cape|shawl|wrap|pashmina|blanket/.test(text))
        return {
          draw: "outer",
          style: "cape",
          sleeves: false,
          length: "hip",
          hood: false,
          belted: false,
          closed,
        };
      if (/vest|gilet/.test(text))
        return {
          draw: "outer",
          style: /puffer|down|quilt|padded/.test(text) ? "puffer" : "jacket",
          sleeves: false,
          length: length("hip"),
          hood,
          belted: false,
          closed,
        };
      if (/puffer|\bdown\b|quilt|padded|parka|\bski\b|snow|anorak/.test(text))
        return {
          draw: "outer",
          style: "puffer",
          sleeves: !draped,
          length: length(/parka|coat/.test(text) ? "thigh" : "hip"),
          hood,
          belted: false,
          closed,
        };
      if (
        /blazer|sports? ?coat|suit (jacket|coat)|tuxedo|dinner jacket/.test(
          text,
        )
      )
        return {
          draw: "outer",
          style: "blazer",
          sleeves: !draped,
          length: length("hip"),
          hood: false,
          belted: false,
          closed,
        };
      if (/trench|coat|duster|robe|gown/.test(text))
        return {
          draw: "outer",
          style: "coat",
          sleeves: !draped,
          length: length(/pea ?coat|rain/.test(text) ? "thigh" : "knee"),
          hood,
          belted: /trench|wrap|robe|gown|belted/.test(text),
          closed,
        };
      return {
        draw: "outer",
        style: "jacket",
        sleeves: !draped,
        length: length(
          /denim|jean|leather|moto|bomber/.test(text) ? "crop" : "hip",
        ),
        hood,
        belted: false,
        closed,
      };
    }
    case "shoes": {
      const shoes = (style: ShoeStyle): Cut => ({ draw: "shoes", style });
      const boot = /boot|chelsea|ugg|wellie|wellington/.test(text);
      if (/over[- ]the[- ]knee|\botk\b|thigh[- ]high/.test(text))
        return shoes("otk");
      if (boot && /knee|tall|riding|thigh/.test(text)) return shoes("knee");
      if (/cowboy|cowgirl|western/.test(text)) return shoes("cowboy");
      if (/\brain|wellie|wellington|rubber/.test(text)) return shoes("rain");
      if (/\bski\b|snowboard/.test(text)) return shoes("ski");
      if (/skate/.test(text)) return shoes("skates");
      if (/snow|winter|ugg|shearling|\bfur\b|moon|duck|apr[eè]s/.test(text))
        return shoes(boot || /ugg/.test(text) ? "snow" : "slippers");
      if (
        /hiking|combat|doc|lug|work boot|timberland|lace[- ]up boot/.test(text)
      )
        return shoes("chunky");
      if (/chelsea/.test(text)) return shoes("chelsea");
      if (boot) return shoes("ankle");
      if (/high[- ]top|converse|chucks?\b/.test(text)) return shoes("hightops");
      if (
        /sneaker|trainer|tennis|running|kicks|runners|water shoe|cleat|gym shoe|walking shoe|golf/.test(
          text,
        )
      )
        return shoes("sneakers");
      if (/wedge|espadrille/.test(text)) return shoes("wedges");
      if (/platform|flatform/.test(text)) return shoes("platforms");
      if (/slingback|sling[- ]back/.test(text)) return shoes("slingbacks");
      if (/block/.test(text)) return shoes("block");
      if (/kitten|low heel/.test(text)) return shoes("kitten");
      if (/strappy|ankle[- ]strap|heeled sandal/.test(text))
        return shoes("strappy");
      if (/heel|pump|stiletto/.test(text)) return shoes("heels");
      if (/flip[- ]?flop|thong sandal/.test(text)) return shoes("flipflops");
      if (/slipper|moccasin/.test(text)) return shoes("slippers");
      if (/mule|clog/.test(text)) return shoes("mules");
      if (/sandal|flip[- ]?flop|slide|birkenstock/.test(text))
        return shoes("sandals");
      if (/oxford|brogue|derb(y|ies)|wing ?tip|dress shoe|monk/.test(text))
        return shoes("oxfords");
      if (/loafer|boat shoe|driving|topsider/.test(text))
        return shoes("loafers");
      if (/mary[- ]?jane|t[- ]strap/.test(text)) return shoes("maryjanes");
      return shoes("flats");
    }
    case "bag": {
      const styles: [RegExp, BagStyle][] = [
        [/belt bag|fanny|bum bag|waist bag|hip pack/, "beltbag"],
        [
          /crossbody|cross[- ]body|sling|messenger|saddle|camera bag|laptop bag/,
          "crossbody",
        ],
        [/duffel|duffle|weekender|overnight|gym bag|holdall/, "duffel"],
        [/tote|shopper|beach|market/, "tote"],
        [/bucket|drawstring|hobo/, "bucket"],
        [/clutch|wristlet|pouch|evening|envelope/, "clutch"],
        [/backpack|rucksack|knapsack|daypack/, "backpack"],
        [
          /top[- ]handle|satchel|handbag|briefcase|doctor|bowling|birkin|kelly/,
          "tophandle",
        ],
        [/\bmini\b|micro|pochette/, "mini"],
      ];
      return {
        draw: "bag",
        style: styles.find(([words]) => words.test(text))?.[1] ?? "shoulder",
      };
    }
    case "under": {
      if (/garter|suspender belt/.test(text)) return { draw: "garter" };
      if (
        /tights|stocking|panty ?hose|hosiery|nylons|hold[- ]?ups|fishnet|(thigh|knee)[- ]highs?(?!.*sock)/.test(
          text,
        )
      )
        return {
          draw: "tights",
          height: /knee/.test(text)
            ? "knee"
            : /stocking|hold[- ]?up|thigh/.test(text)
              ? "thigh"
              : "waist",
        };
      if (/sock/.test(text))
        return {
          draw: "socks",
          height: /thigh|over[- ]the[- ]knee/.test(text)
            ? "thigh"
            : /knee|ski|compression|tall/.test(text)
              ? "knee"
              : /ankle|no[- ]show|liner|low|footie/.test(text)
                ? "ankle"
                : "crew",
        };
      if (
        /shapewear|spanx|shaper|slip shorts?|waist trainer|control/.test(text)
      )
        return {
          draw: "shapewear",
          style: /bodysuit|body ?shaper|one-piece/.test(text)
            ? "bodysuit"
            : "shorts",
        };
      if (/\bbras?\b|bralette|bandeau|nipple|pasties|lingerie/.test(text))
        return {
          draw: "bra",
          straps: !/strapless|bandeau|stick|adhesive|nipple|pasties/.test(text),
        };
      if (
        /underwear|undies|pant(y|ies)|briefs?|thong|boxers?|knickers|boy ?shorts?|trunks/.test(
          text,
        )
      )
        return {
          draw: "briefs",
          rise: /boxer|boy ?short|trunks/.test(text)
            ? "boxer"
            : /high|full/.test(text)
              ? "high"
              : "low",
        };
      if (
        /(long johns|thermal|base layer).*(legging|pants|bottoms)|long johns/.test(
          text,
        )
      )
        return {
          draw: "pants",
          leg: "skinny",
          length: "full",
          denim: false,
          finish: "none",
        };
      if (/teddy/.test(text))
        return {
          draw: "top",
          neck: neckFor(text, "straps"),
          sleeve: sleeveFor(text, "none"),
          fit: "fitted",
          length: "waist",
          knit: false,
          hood: false,
          closure: "none",
          body: true,
        };
      if (/cami|bodysuit|thermal|base layer|undershirt/.test(text))
        return {
          draw: "top",
          neck: neckFor(
            text,
            /undershirt|thermal|base layer/.test(text) ? "crew" : "scoop",
          ),
          sleeve: sleeveFor(text, /undershirt/.test(text) ? "short" : "long"),
          fit: "fitted",
          length: "waist",
          knit: false,
          hood: false,
          closure: "none",
        };
      if (/\bslips?\b|chemise|babydoll|negligee/.test(text))
        return {
          draw: "dress",
          neck: neckFor(text, "straps"),
          sleeve: "none",
          fit: "fitted",
          shape: "pencil",
          length: skirtLengthFor(text, "mini"),
          knit: false,
        };
      return null;
    }
    case "accessory": {
      const style = extraFor(text);
      if (!style) return null;
      const clear = EXTRAS[style].place === "eyes" && isClear(text);
      return { draw: "accessory", style, ...(clear ? { clear } : {}) };
    }
    default:
      return null;
  }
}

/** Works out how to draw a piece from its name. Null when it isn't drawn. */
export function lookFor(name: string, slot: CroquisSlot): Look | null {
  const { brand, text } = brandIn(name, slot);
  const cut = cutFor(text, slot);
  if (!cut) return null;
  const closure = cut.draw === "outer" ? closureFor(text) : undefined;
  const paint = paintFor(text);
  const usual = paint.colorKnown ? undefined : usualColor(cut);
  const look = {
    name,
    ...(brand ? { brand } : {}),
    ...paint,
    ...(usual ? { color: usual, colorKnown: true } : {}),
    ...cut,
    ...(closure ? { closure } : {}),
    ...(cut.draw === "outer" && trimmed(text) ? { trim: true } : {}),
  };
  return slot === "under" ? { ...look, under: true } : look;
}

/** Whether fur edges a coat that is made of something else. */
const trimmed = (text: string) =>
  /(fur|shearling|sherpa|fox|mink)[- ]?(trim|lined|lining|hood|collar|cuffs?)/.test(
    text,
  );

/** How a jacket or coat fastens, when its name says. */
function closureFor(text: string): Closure | undefined {
  if (/open[- ]front|waterfall|buttonless|draped/.test(text)) return "none";
  if (/double[- ]breasted|pea ?coat|trench/.test(text)) return "double";
  if (
    /zip|bomber|\bmoto\b|biker|track|windbreaker|anorak|fleece|\bski\b|puffer|parka|softshell/.test(
      text,
    )
  )
    return "zip";
  if (/button|snap/.test(text)) return "buttons";
  return undefined;
}

const DEFAULT_HAIR: Hair = { style: "long", color: "#4a3024" };
// Words that only ever describe hair, so they count wherever they appear.
const HAIR_WORDS: [RegExp, Hair["style"]][] = [
  [/(space|double) buns/, "space-buns"],
  [/half[- ]up/, "half-up"],
  [/top[- ]?knot|(high|top) bun/, "top-knot"],
  [/low bun|chignon/, "low-bun"],
  [/\bbun\b|updo/, "bun"],
  [/pony/, "ponytail"],
  [/(side|fishtail) (braid|plait)/, "side-braid"],
  [/braid|plait|pigtail/, "braids"],
  [/\blob\b|long bob/, "lob"],
  [/\bbob\b/, "bob"],
  [/pixie/, "pixie"],
  [/buzz/, "short"],
  [/afro/, "afro"],
  [/\blocs\b|dreadlocks/, "locs"],
  [/blowout|ringlets|\bcurls\b/, "curly"],
  [/\bwaves\b/, "wavy"],
  [/\bbangs\b/, "fringe"],
];
// Words that could be about lashes or lips too: they need hair named nearby.
const LOOSE_HAIR_WORDS: [RegExp, Hair["style"]][] = [
  [/short|cropped/, "short"],
  [/curl|coil/, "curly"],
  [/wave|wavy/, "wavy"],
  [/fringe/, "fringe"],
  [/long|straight|sleek|down/, "long"],
];
const HAIR_SHADES: [RegExp, string][] = [
  [/platinum|bleach/, "#ece0c4"],
  [/blonde?/, "#dcbd7c"],
  [/auburn|ginger|redhead/, "#a8502e"],
  [/brunette/, "#4a3024"],
];
const LOOSE_HAIR_SHADES: [RegExp, string][] = [
  [/honey|golden/, "#dcbd7c"],
  [/copper/, "#a8502e"],
  [/pink|rose/, "#e58fa9"],
  [/\bred\b/, "#b8322c"],
  [/purple|lilac|lavender|violet/, "#9b7fc4"],
  [/blue|teal/, "#5b8fc9"],
  [/green/, "#5f9b78"],
  [/white/, "#f1ede4"],
  [/gr[ae]y|silver/, "#b9b6b2"],
  [/black|jet/, "#221d1c"],
  [/brown|chestnut|chocolate/, "#4a3024"],
];
const HAIR_NAMED = /hair|wig|locks|extensions|bangs|fringe/;
const found = <T>(table: [RegExp, T][], text: string) =>
  table.find(([words]) => words.test(text))?.[1];

/**
 * Reads hair and lip colour from an outfit's styling note. Whatever the note
 * leaves out stays as the person usually wears it, so "blonde bob wig" is one
 * outfit's change and the next outfit is back to their own hair.
 */
export function stylingFor(
  note: string,
  usual: Hair = DEFAULT_HAIR,
): Pick<FigureOptions, "hair" | "lips"> {
  const text = note.toLowerCase();
  // The parts of the note that talk about hair: "red lip, pink wig" has one.
  const aboutHair = text
    .split(/[,.;\n/+&]|\band\b|\bwith\b/)
    .filter(
      (part) => HAIR_NAMED.test(part) || found(HAIR_WORDS, part) !== undefined,
    )
    .join(" ");
  const hair: Hair = {
    style:
      found(HAIR_WORDS, text) ??
      found(LOOSE_HAIR_WORDS, aboutHair) ??
      usual.style,
    color:
      found(HAIR_SHADES, text) ??
      found(LOOSE_HAIR_SHADES, aboutHair) ??
      usual.color,
  };
  const lips = /red lip/.test(text)
    ? "#b3262b"
    : /berry|plum|wine/.test(text)
      ? "#7b2a45"
      : /lip|gloss/.test(text)
        ? "#c9716f"
        : undefined;
  return { hair, lips };
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

/** A leg and its foot in one line, from a height down to the toes. */
function legAndFoot(topY: number, extra: number): Pt[] {
  const ys = [topY, ...LEG_YS.filter((y) => y > topY + 8)];
  const side = (out: 1 | -1) =>
    ys.map((y): Pt => {
      const [x, , half] = legRib(y, extra);
      return [x + out * half, y];
    });
  const [outerTop, ...outer] = side(1);
  const [innerTop, ...inner] = side(-1);
  const e = extra * 0.5;
  return [
    ...corner(...outerTop),
    ...outer,
    [138.5 + e, 498],
    [135 + e, 517 + e],
    [131.5, 521 + e],
    [128.5 - e, 516 + e],
    [127 - e, 498],
    ...inner.reverse(),
    ...corner(...innerTop),
  ];
}

// The right side of her in one line, as [distance from the centre, y]: neck,
// shoulder, arm, hand and back up to the armpit, waist, hip, leg and foot.
const SILHOUETTE: Pt[] = [
  ...corner(6.6, 56),
  [6.2, 72],
  [7.8, 80.5],
  [14.5, 85.6],
  [26, 88.6],
  [37.5, 91.6],
  [45.2, 97.6],
  [48.6, 108],
  [50.6, 124],
  [52.4, 142],
  [54.4, 163],
  [55.8, 184],
  [56.8, 206],
  [57.4, 226],
  [57.6, 246],
  [58, 261],
  [60.2, 273],
  [59.6, 286],
  [57, 296.5],
  [54.6, 300],
  [52.4, 296],
  [51, 286],
  [50.4, 273],
  [50, 262],
  [48.4, 244],
  [46.6, 224],
  [45.4, 204],
  [43.8, 184],
  [41, 162],
  [37.8, 141],
  [35, 127],
  ...corner(32.4, 117),
  [30.6, 131],
  [25, 152],
  [20, 176],
  [27, 200],
  [33, 224],
  ...legAndFoot(250, 0)
    .slice(2, -2)
    .map(([x, y]): Pt => [x - CX, y]),
  ...corner(0, 258),
];

function body(skin: string): Shape[] {
  const flesh = { color: skin, colorKnown: true };
  // Dark ink would vanish on deep skin, so its folds are a lighter brown.
  const fold: Partial<Shape> = isDeep(skin)
    ? { line: "none", stroke: "#b98a6c", strokeWidth: 0.7 }
    : { opacity: 0.4 };
  return [
    paint(sym(SILHOUETTE), flesh),
    ...both([
      [CX + 4, 92.4],
      [CX + 14, 90.6],
      [CX + 25, 92.6],
    ]).map((points) => seam(points, fold)),
    paint(
      sym([
        [0, 18],
        [12, 21],
        [17, 36],
        [15.5, 52],
        [9, 63],
        [0, 68],
      ]),
      flesh,
    ),
  ];
}

// ---------------------------------------------------------------------------
// Garments
// ---------------------------------------------------------------------------

const WHITE: Paint = { color: "#fbf9f3", colorKnown: true };
const METAL: Paint = { color: "#c5c7ca", colorKnown: true };
const FUR_TRIM: Paint = { color: "#cdb596", colorKnown: true, material: "fur" };

const button = (x: number, y: number, r: number): Shape => ({
  d: circle(x, y, r),
  fill: "#fbf9f3",
  line: "detail",
});

/** A zip done up, from its pull down to where it ends. */
const zipLine = (fromY: number, toY: number): Shape[] => [
  seam([
    [CX, fromY],
    [CX, toY],
  ]),
  {
    d: path([
      ...corner(CX - 1.6, fromY),
      ...corner(CX + 1.6, fromY),
      ...corner(CX + 1.6, fromY + 7),
      ...corner(CX - 1.6, fromY + 7),
    ]),
    fill: METAL.color,
    line: "detail",
  },
];

const EASE: Record<Fit, number> = {
  fitted: 1.5,
  regular: 4.5,
  relaxed: 7.5,
  oversized: 12,
};
const DRAPE: Record<Fit, number> = {
  fitted: 0,
  regular: 0.45,
  relaxed: 0.8,
  oversized: 1,
};

/** Necklines with nothing to hang a sleeve from. */
const BARE_ARMED = new Set<Neck>([
  "halter",
  "oneshoulder",
  "straps",
  "strapless",
]);

/** Where a sleeve is sewn on: loose clothes drop it down the arm a little. */
const shoulderTip = (ease: number): Pt => {
  const drop = Math.max(0, ease - 5);
  return [40 + drop * 0.7, 91 + drop * 0.3];
};
/** From the shoulder round the armhole to the armpit. */
const armhole = (ease: number): Pt[] => [
  [28, 88.9],
  ...corner(...shoulderTip(ease)),
  [35.5 + ease * 0.9, 105],
  ...corner(31 + ease, 119 + ease * 0.3),
];
/** How many of those points lie past the tip. */
const PAST_TIP = 4;

/** Neckline to armpit, down the right side. */
function bodice(neck: Neck, sleeved: boolean, ease: number): Pt[] {
  const armpit: Pt = [31 + ease, 119 + ease * 0.3];
  const shoulder: Pt[] = sleeved
    ? armhole(ease)
    : [...corner(28, 89), [25.5, 103], armpit];
  switch (neck) {
    case "strapless":
      return [[0, 124], [16, 120.5], ...corner(31 + ease, 124)];
    case "sweetheart":
      // A heart over the bust: strapless, or held by sleeves at the shoulder.
      return sleeved
        ? [
            ...corner(0, 122),
            [7, 114.5],
            [14, 111.5],
            ...corner(18.5, 113),
            ...corner(15.5, 86),
            ...shoulder,
          ]
        : [
            ...corner(0, 128),
            [5, 121],
            [15, 115],
            [25, 117.5],
            ...corner(31 + ease, 123.5),
          ];
    // Drawn by `outline`, which has a side for each shoulder.
    case "oneshoulder":
      return [...corner(13, 86), ...shoulder];
    case "offshoulder":
      return [[0, 111], [16, 109], ...corner(32 + ease, 110.5)];
    case "halter":
      return [
        ...corner(0, 103),
        ...corner(6.5, 81),
        ...corner(10.5, 80.5),
        [20.5, 101],
        armpit,
      ];
    case "cowl":
      return [[0, 109], [9, 103], ...corner(15, 86), ...shoulder];
    case "boat":
      return sleeved
        ? [[0, 90.5], [13, 89], ...corner(26, 87.5), ...shoulder]
        : [[0, 90.5], [12, 89.5], ...corner(21, 87.5), ...shoulder];
    case "straps":
      return [[0, 122], [9, 118], ...corner(17, 115), [24, 121], armpit];
    case "v":
      return [...corner(0, 118), ...corner(11.5, 84.5), ...shoulder];
    case "collar":
      return [...corner(0, 108), ...corner(10.5, 84), ...shoulder];
    case "scoop":
      return [[0, 106], [9, 101], ...corner(14, 85.5), ...shoulder];
    case "square":
      return [[0, 101], ...corner(14, 101), ...corner(15, 86), ...shoulder];
    default:
      return [[0, 91.5], [7, 90], ...corner(11.5, 84.5), ...shoulder];
  }
}

/** A whole front: the neckline, both sides, and the hem given in `rest`. */
function outline(
  neck: Neck,
  sleeved: boolean,
  ease: number,
  rest: readonly Pt[],
): Pt[] {
  if (neck !== "oneshoulder")
    return sym([...bodice(neck, sleeved, ease), ...rest]);
  // Over one shoulder, and under the other arm.
  return [
    ...[...bodice(neck, false, ease), ...rest].map(
      ([dx, y]) => [CX + dx, y] as const,
    ),
    ...[...rest]
      .reverse()
      .filter(([dx]) => dx !== 0)
      .map(([dx, y]) => [CX - dx, y] as const),
    ...corner(CX - 31 - ease, 124),
    [CX - 11, 112],
  ];
}

const INKED: Partial<Shape> = { line: "ink" };

/**
 * The front of something with sleeves. The shoulder runs on into the sleeve in
 * one line, and the armhole is a fine seam.
 */
function sleevedFront(
  look: Paint,
  neck: Neck,
  ease: number,
  rest: readonly Pt[],
): Shape[] {
  const top = bodice(neck, true, ease);
  // Fur hides its seams.
  if (look.material === "fur") return [paint(sym([...top, ...rest]), look)];
  const place = ([dx, y]: Pt): Pt => [CX + dx, y];
  const neckline = top.slice(0, -PAST_TIP + 1).map(place);
  const hem = [top[top.length - 1], ...rest].map(place);
  return [
    paint(sym([...top, ...rest]), look, { line: "none" }),
    ...both(top.slice(-PAST_TIP).map(place)).map((points) => seam(points)),
    seam([...flip(neckline).reverse(), ...neckline], INKED),
    seam([...hem, ...flip(hem).reverse()], INKED),
  ];
}

/** The side seam from the armpit down, hugging the body or hanging straight. */
function sideSeam(toY: number, ease: number, drape: number, flare = 0): Pt[] {
  const fromY = 119 + ease * 0.3;
  const endHalf =
    Math.max(at(BODY_HALF, Math.min(toY, 252)) + ease, 27 + ease) + flare;
  const points: Pt[] = [];
  for (let y = fromY + 22; y < toY - 10; y += 22) {
    const hang = lerp(31 + ease, endHalf, (y - fromY) / (toY - fromY));
    points.push([lerp(at(BODY_HALF, Math.min(y, 252)) + ease, hang, drape), y]);
  }
  return [...points, ...corner(endHalf, toY)];
}

function sleeve(
  length: Sleeve,
  ease: number,
  cuffed: boolean,
  /** Where it is sewn on, or null when it starts below a bare shoulder. */
  tip: Pt | null,
): Pt[] | null {
  if (length === "none") return null;
  const end = { short: 0.46, elbow: 1.15, long: 2.04 }[length];
  const top = arm(0.1);
  const ribs: Rib[] = tip ? [] : [[top[0], top[1], top[2] + ease]];
  for (let t = 0.25; t < end - 0.1; t += 0.25) {
    const [x, y, half] = arm(t);
    ribs.push([x, y, half + ease]);
  }
  const [x, y, half] = arm(end);
  ribs.push([x, y, half + (cuffed ? Math.min(ease, 2.5) : ease)]);
  if (!tip) return tube(ribs);
  // The cap carries the shoulder over into the arm.
  return [
    ...corner(CX + 28, 88.9),
    [CX + tip[0], tip[1]],
    [Math.max(CX + 46.6 + ease * 0.6, CX + tip[0] + 4), 96 + tip[1] - 91],
    [CX + 49.8 + ease * 0.95, 106],
    ...tube(ribs).slice(1, -1),
    [CX + 30, 104],
  ];
}

const SLEEVE_EASE: Record<Fit, number> = {
  fitted: 1.6,
  regular: 3.4,
  relaxed: 5.4,
  oversized: 8,
};

/** A line across the sleeve at one point of the arm, for cuffs and quilting. */
function sleeveBand(t: number, ease: number): Pt[] {
  const [x, y, half] = arm(t);
  return [
    [x - half - ease, y - 1],
    [x + half + ease, y + 1],
  ];
}

function ribbing(fromX: number, toX: number, y: number): Shape[] {
  const ticks: Shape[] = [];
  for (let x = fromX + 3; x < toX - 2; x += 4.5)
    ticks.push(
      seam([
        [x, y - 6],
        [x, y - 0.5],
      ]),
    );
  return ticks;
}

function collarFlaps(look: Paint): Shape[] {
  const flap: Pt[] = [
    ...corner(CX + 10.5, 83),
    ...corner(CX + 19, 98),
    ...corner(CX + 1.5, 108),
    [CX + 1, 93],
  ];
  return both(flap).map((points) => paint(points, look));
}

function hoodShapes(look: Paint): Shape[] {
  const half: Pt[] = [
    ...corner(CX + 9, 86),
    [CX + 20, 73],
    [CX + 29, 84],
    ...corner(CX + 17, 97),
  ];
  return both(half).map((points) => paint(points, look));
}

/** The folds of a draped cowl, hanging from the shoulders. */
function cowlFolds(): Shape[] {
  return [
    seam([
      [CX - 18, 90.5],
      [CX, 115.5],
      [CX + 18, 90.5],
    ]),
    seam(
      [
        [CX - 22, 96],
        [CX, 123],
        [CX + 22, 96],
      ],
      { opacity: 0.6 },
    ),
  ];
}

/** The fold-over band of an off-the-shoulder neckline, across both arms. */
function shoulderBand(look: Paint, ease: number): Shape[] {
  return [
    paint(
      sym([
        [0, 104.5],
        [24, 102.5],
        ...corner(49 + ease, 103.5),
        ...corner(50 + ease, 115.5),
        [26, 115],
        [0, 117],
      ]),
      look,
    ),
  ];
}

/** The stiff seams of a corset, from the top edge down to `toY`. */
function boning(toY: number): Shape[] {
  return [
    seam([
      [CX, 129],
      [CX, toY + 7],
    ]),
    ...both([
      [CX + 9, 123.5],
      [CX + 7, 150],
      [CX + 7.5, toY + 4.5],
    ]).map((points) => seam(points)),
    ...both([
      [CX + 19.5, 123],
      [CX + 15.5, 150],
      [CX + 16, toY + 1.5],
    ]).map((points) => seam(points)),
  ];
}

/** Thin straps over the shoulders, or up round the neck for a halter. */
function thinStraps(look: Paint, fromX = 17, fromY = 116, toX = 13.5): Shape[] {
  return both(
    tube([
      [CX + fromX, fromY, 1.3],
      [CX + toX, toX < 10 ? 81 : 85, 1.3],
    ]),
  ).map((points) => paint(points, look));
}

/** Down the sides to the leg openings, for what closes between the legs. */
const LEOTARD: Pt[] = [
  ...[136, 152, 176, 200].map((y): Pt => [at(BODY_HALF, y) + 0.8, y]),
  ...corner(at(BODY_HALF, 217) + 0.8, 217),
  [23, 236],
  [10, 252],
  [0, 258.5],
];

function topShapes(
  look: Paint,
  cut: Extract<Cut, { draw: "top" }>,
  /** Goes into a waistband, so its hem mustn't show beside it. */
  tucked = false,
): Shape[] {
  const ease = EASE[cut.fit];
  const hemY =
    (cut.boned && cut.length === "crop"
      ? 171
      : {
          crop: 158,
          waist: tucked ? 181 : 198,
          hip: 216,
          long: 254,
        }[cut.length]) + (cut.fit === "oversized" ? 8 : 0);
  const dropped = cut.neck === "offshoulder";
  const sleeved = cut.sleeve !== "none" && !BARE_ARMED.has(cut.neck);
  const loose = sideSeam(hemY, ease, DRAPE[cut.fit]);
  const side = tucked
    ? [...loose.slice(0, -3), ...corner(21.5, 172), ...corner(21.5, hemY)]
    : loose;
  const hemHalf = side[side.length - 1][0];
  const shapes: Shape[] = [];

  const limb = sleeved
    ? sleeve(
        cut.sleeve,
        SLEEVE_EASE[cut.fit],
        cut.knit,
        dropped ? null : shoulderTip(ease),
      )
    : null;
  if (limb) shapes.push(...both(limb).map((points) => paint(points, look)));
  if (cut.hood) shapes.push(...hoodShapes(look));
  if (cut.neck === "straps") shapes.push(...thinStraps(look));
  const below: Pt[] =
    cut.body && !tucked
      ? LEOTARD
      : [
          ...side,
          // A corset comes to a point at the front.
          ...(cut.boned ? corner(0, hemY + 9) : [[0, hemY + 2] as const]),
        ];
  shapes.push(
    ...(sleeved && !dropped
      ? sleevedFront(look, cut.neck, ease, below)
      : [paint(outline(cut.neck, sleeved, ease, below), look)]),
  );

  if (cut.neck === "turtle")
    shapes.push(
      paint(
        sym([[0, 70.5], ...corner(8.5, 69), ...corner(11, 88), [0, 92]]),
        look,
      ),
      seam([
        [CX - 9, 78],
        [CX, 80],
        [CX + 9, 78],
      ]),
    );
  if (cut.neck === "collar")
    shapes.push(...collarFlaps(cut.contrast ? WHITE : look));
  if (cut.neck === "cowl") shapes.push(...cowlFolds());
  if (dropped)
    shapes.push(...shoulderBand(look, sleeved ? SLEEVE_EASE[cut.fit] : 0));
  if (cut.boned) shapes.push(...boning(hemY));
  if (cut.closure === "buttons" || cut.closure === "placket") {
    const from = cut.neck === "crew" ? 92 : 108;
    const to = cut.closure === "placket" ? from + 30 : hemY + 1;
    shapes.push(
      seam([
        [CX, from],
        [CX + 0.5, to],
      ]),
    );
    if (cut.closure === "placket")
      shapes.push(
        seam([...corner(CX + 6, from), ...corner(CX + 6, to), [CX, to]]),
        button(CX + 3, from + 9, 1.1),
        button(CX + 3, from + 20, 1.1),
      );
    else
      for (let y = from + 14; y < hemY - 6; y += 20)
        shapes.push(button(CX + 3.5, y, 1.1));
  }
  if (cut.closure === "halfzip") shapes.push(...zipLine(74, 122));
  if (cut.closure === "zip") shapes.push(...zipLine(cut.hood ? 92 : 74, hemY));
  // Buttoned at the wrist, and in white on a banker's shirt.
  if (cut.sleeve === "long" && sleeved && cut.closure === "buttons") {
    const [from, to] = [arm(1.84), arm(2.04)];
    const cuffEase = SLEEVE_EASE[cut.fit] + 0.5;
    if (cut.contrast)
      shapes.push(
        ...both(
          tube([
            [from[0], from[1], from[2] + cuffEase],
            [to[0], to[1], to[2] + cuffEase],
          ]),
        ).map((points) => paint(points, WHITE)),
      );
    else
      shapes.push(
        ...both(sleeveBand(1.86, cuffEase - 0.5)).map((points) => seam(points)),
      );
  }
  if (cut.bow) shapes.push(...bow(look, CX, 95, 13, 42));
  if (cut.knit) {
    shapes.push(
      seam([
        [CX - hemHalf + 1, hemY - 6.5],
        [CX, hemY - 5],
        [CX + hemHalf - 1, hemY - 6.5],
      ]),
      ...ribbing(CX - hemHalf, CX + hemHalf, hemY),
    );
    if (cut.sleeve === "long" && sleeved)
      shapes.push(...both(sleeveBand(1.86, 2.5)).map((points) => seam(points)));
  }
  if (cut.hood)
    shapes.push(
      ...both([
        [CX + 5, 93],
        [CX + 6, 120],
      ]).map((points) => seam(points)),
      seam([
        [CX - 17, hemY - 10],
        [CX - 12, hemY - 34],
        [CX + 12, hemY - 34],
        [CX + 17, hemY - 10],
      ]),
    );
  return shapes;
}

/**
 * Daylight between the legs, or trousers read as a long skirt from afar. At
 * the hem it closes, so the shaft of a boot does not show through.
 */
const LEG_EDGES: Record<Leg, { outer: Pt[]; inner: Pt[] }> = {
  skinny: {
    outer: [
      [250, 34.5],
      [300, 31],
      [362, 24.5],
      [400, 25],
      [440, 21.5],
      [488, 18],
    ],
    inner: [
      [256, 0.5],
      [300, 2.5],
      [362, 4.5],
      [400, 3.5],
      [440, 5.5],
      [488, 6],
    ],
  },
  straight: {
    outer: [
      [250, 36.5],
      [362, 28.5],
      [488, 24],
    ],
    inner: [
      [256, 0.5],
      [300, 2.5],
      [362, 4.5],
      [420, 3.8],
      [488, 1.2],
    ],
  },
  wide: {
    outer: [
      [250, 38.5],
      [362, 39],
      [488, 45],
    ],
    inner: [
      [256, 0.5],
      [300, 3],
      [362, 5.5],
      [420, 4.8],
      [488, 1.5],
    ],
  },
  flare: {
    outer: [
      [250, 35.5],
      [362, 25.5],
      [420, 25],
      [488, 33],
    ],
    inner: [
      [256, 0.5],
      [300, 2.5],
      [362, 4.5],
      [420, 4.5],
      [488, 1.2],
    ],
  },
  jogger: {
    outer: [
      [250, 38.5],
      [362, 30],
      [466, 26.5],
      [488, 19.5],
    ],
    inner: [
      [256, 0.5],
      [300, 2],
      [362, 3],
      [466, 4],
      [488, 6],
    ],
  },
};

const PANT_HEM: Record<PantLength, number> = {
  micro: 274,
  short: 298,
  mid: 326,
  bermuda: 352,
  capri: 420,
  cropped: 462,
  full: 488,
};

const WAIST_Y = 171;
const WAIST_HALF = at(BODY_HALF, WAIST_Y) + 2;

function pantsShapes(
  look: Paint,
  cut: Omit<Extract<Cut, { draw: "pants" }>, "draw">,
): Shape[] {
  const { outer, inner } = LEG_EDGES[cut.leg];
  const hemY = PANT_HEM[cut.length];
  const flare = hemY < 330 && cut.leg !== "skinny" ? 2.5 : 0;
  const ys = [250, 300, 362, 400, 440, 466].filter((y) => y < hemY - 10);
  const right: Pt[] = [
    ...corner(WAIST_HALF, WAIST_Y),
    [outer[0][1] - 1.5, 222],
    ...ys.map((y) => [at(outer, y), y] as const),
    ...corner(at(outer, hemY) + flare, hemY),
    ...corner(at(inner, hemY), hemY + 1),
    ...ys
      .filter((y) => y > 256)
      .reverse()
      .map((y) => [at(inner, y), y] as const),
    ...corner(0, 256),
  ];
  const shapes = [paint(sym(right), look)];
  shapes.push(
    seam([
      [CX - WAIST_HALF, WAIST_Y + 6],
      [CX, WAIST_Y + 7],
      [CX + WAIST_HALF, WAIST_Y + 6],
    ]),
    seam([
      [CX, WAIST_Y + 7],
      [CX + 1, 204],
      [CX - 0.5, 218],
    ]),
  );
  if (cut.denim)
    shapes.push(
      ...both([
        [CX + WAIST_HALF - 2, WAIST_Y + 7],
        [CX + 20, 191],
        [CX + 31, 196],
      ]).map((points) => seam(points)),
    );
  else if (cut.leg !== "skinny" && hemY > 300 && cut.finish !== "sport")
    shapes.push(
      ...both([
        [CX + (at(outer, 270) + at(inner, 270)) / 2, 268],
        [CX + (at(outer, hemY) + at(inner, hemY)) / 2, hemY - 2],
      ]).map((points) => seam(points, { opacity: 0.45 })),
    );
  if (cut.leg === "jogger" && cut.length === "full")
    shapes.push(
      ...both([
        [CX + at(inner, 478), 478],
        [CX + at(outer, 478), 478],
      ]).map((points) => seam(points)),
    );
  shapes.push(...finishShapes(look, cut, hemY, flare));
  return shapes;
}

/** Cargo pockets, pleats, a side stripe or a torn hem. */
function finishShapes(
  look: Paint,
  { leg, finish, length }: Omit<Extract<Cut, { draw: "pants" }>, "draw">,
  hemY: number,
  flare: number,
): Shape[] {
  const { outer, inner } = LEG_EDGES[leg];
  switch (finish) {
    case "cargo": {
      const top = Math.min(292, hemY - 42);
      const edge = (y: number) => CX + at(outer, y) + 2;
      return both([
        ...corner(edge(top) - 15, top),
        ...corner(edge(top), top),
        ...corner(edge(top + 30), top + 30),
        ...corner(edge(top + 30) - 15, top + 30),
      ]).flatMap((points, side) => [
        paint(points, look),
        seam(
          [
            [points[0][0], top + 8],
            [points[2][0], top + 8],
          ],
          { opacity: side ? 0.7 : 0.8 },
        ),
      ]);
    }
    case "tailored":
      return [
        ...both([
          [CX + 9.5, WAIST_Y + 7],
          [CX + 10.5, WAIST_Y + 24],
        ]).map((points) => seam(points)),
        // Turned up at the hem, unless they reach the floor.
        ...(length === "full"
          ? []
          : both([
              [CX + at(inner, hemY - 7) + 0.4, hemY - 7],
              [CX + at(outer, hemY - 7) + flare, hemY - 7],
            ]).map((points) => seam(points))),
      ];
    case "sport": {
      const ys = [186, 224, 262, 300, 362, 420, 484].filter((y) => y < hemY);
      const pale = look.color === INK_PAPER || !isDeep(look.color);
      return [
        ...both(
          [...ys, hemY - 1].map(
            (y): Pt => [
              CX +
                (y < 224
                  ? lerp(WAIST_HALF, outer[0][1] - 1.5, (y - WAIST_Y) / 53)
                  : at(outer, y)) -
                3.4,
              y,
            ],
          ),
        ).map((points) =>
          seam(points, {
            stroke: pale ? "#4a4847" : "#fbf9f3",
            strokeWidth: 1.7,
            line: "none",
            opacity: 0.9,
          }),
        ),
        ...both([
          [CX + 1.4, WAIST_Y + 5],
          [CX + 3.4, WAIST_Y + 13],
          [CX + 2.8, WAIST_Y + 22],
        ]).map((points) =>
          seam(points, { stroke: "#fbf9f3", strokeWidth: 1.2, line: "detail" }),
        ),
      ];
    }
    case "raw": {
      const [from, to] = [at(inner, hemY) + 1, at(outer, hemY) + flare];
      const threads: Pt[][] = [];
      for (let dx = from; dx < to; dx += 2.4)
        threads.push([
          [CX + dx, hemY],
          [CX + dx + 0.5, hemY + 4],
        ]);
      return threads.flatMap((points) =>
        both(points).map((side) => seam(side)),
      );
    }
    default:
      return [];
  }
}

const HEM_Y: Record<SkirtLength, number> = {
  micro: 276,
  mini: 296,
  knee: 366,
  midi: 426,
  maxi: 494,
};

/** How far out the leg's outer edge is at a height. */
const legOuter = (y: number) => at(LEG_X, y) + at(LEG_HALF, y);
const hugs = (shape: SkirtShape) => shape === "bodycon" || shape === "bandage";

function skirtHalf(shape: SkirtShape, hemY: number) {
  if (hugs(shape)) return legOuter(hemY) + 2.5;
  return shape === "pencil"
    ? Math.max(28.5, 35 - (hemY - 224) * 0.045)
    : 36 + (hemY - 224) * (shape === "pleated" ? 0.19 : 0.16);
}

/** A skirt's side from the hip to the hem, as [distance from centre, y]. */
function skirtSide(shape: SkirtShape, hemY: number, ease = 0): Pt[] {
  const hem = corner(skirtHalf(shape, hemY) + ease * 0.6, hemY);
  if (!hugs(shape))
    return [
      [(shape === "pencil" ? 34.5 : 36) + ease - (ease ? 0.5 : 0), 224],
      ...hem,
    ];
  // Close to the body all the way down: over the hip, in at the knee.
  return [
    [34.5 + ease, 224],
    ...[262, 300, 340, 366, 400, 440]
      .filter((y) => y < hemY - 12)
      .map((y) => [legOuter(y) + 2.5 + ease * 0.6, y] as const),
    ...hem,
  ];
}

/** The sewn bands of a bandage skirt or dress, between two heights. */
function bands(
  fromY: number,
  toY: number,
  halfAt: (y: number) => number,
): Shape[] {
  const lines: Shape[] = [];
  for (let y = fromY; y < toY - 5; y += 13) {
    const half = halfAt(y) - 0.6;
    lines.push(
      seam([
        [CX - half, y],
        [CX, y + 1.4],
        [CX + half, y],
      ]),
    );
  }
  return lines;
}

/** A wrap's overlapping edge down the skirt, and its tie at the waist. */
function wrapLines(hemHalf: number, hemY: number): Shape[] {
  return [
    seam([
      [CX - WAIST_HALF + 5, WAIST_Y + 7],
      [CX + hemHalf * 0.2, lerp(WAIST_Y, hemY, 0.55)],
      [CX + hemHalf * 0.5, hemY + 2],
    ]),
    seam([
      [CX + WAIST_HALF - 2, WAIST_Y + 5],
      [CX + WAIST_HALF + 4, WAIST_Y + 18],
      [CX + WAIST_HALF + 2, WAIST_Y + 31],
    ]),
    seam([
      [CX + WAIST_HALF - 2, WAIST_Y + 5],
      [CX + WAIST_HALF + 9, WAIST_Y + 14],
      [CX + WAIST_HALF + 10, WAIST_Y + 25],
    ]),
  ];
}

function skirtShapes(
  look: Paint,
  cut: Extract<Cut, { draw: "skirt" }>,
): Shape[] {
  const hemY = HEM_Y[cut.length];
  const hemHalf = skirtHalf(cut.shape, hemY);
  const side = skirtSide(cut.shape, hemY);
  const shapes = [
    paint(
      sym([
        ...corner(WAIST_HALF, WAIST_Y),
        ...side,
        [hemHalf * 0.5, hemY + 3],
        [0, hemY + 2],
      ]),
      look,
    ),
    seam([
      [CX - WAIST_HALF, WAIST_Y + 6],
      [CX, WAIST_Y + 7],
      [CX + WAIST_HALF, WAIST_Y + 6],
    ]),
  ];
  if (cut.shape === "pleated")
    for (let i = -3; i <= 3; i++)
      shapes.push(
        seam([
          [CX + (i * WAIST_HALF) / 3.6, WAIST_Y + 7],
          [CX + (i * hemHalf) / 3.5, hemY + 1],
        ]),
      );
  if (cut.shape === "bandage")
    shapes.push(
      ...bands(WAIST_Y + 19, hemY, (y) =>
        y < 224
          ? lerp(WAIST_HALF, 34.5, (y - WAIST_Y) / (224 - WAIST_Y))
          : legOuter(y) + 2.5,
      ),
    );
  if (cut.shape === "wrap") shapes.push(...wrapLines(hemHalf, hemY));
  return shapes;
}

function dressShapes(
  look: Paint,
  cut: Extract<Cut, { draw: "dress" }>,
): Shape[] {
  const ease = EASE[cut.fit];
  const hemY = HEM_Y[cut.length];
  const hemHalf = skirtHalf(cut.shape, hemY) + ease * 0.6;
  const dropped = cut.neck === "offshoulder";
  const sleeved = cut.sleeve !== "none" && !BARE_ARMED.has(cut.neck);
  const shapes: Shape[] = [];
  const limb = sleeved
    ? sleeve(
        cut.sleeve,
        SLEEVE_EASE[cut.fit],
        cut.knit,
        dropped ? null : shoulderTip(ease),
      )
    : null;
  if (limb) shapes.push(...both(limb).map((points) => paint(points, look)));
  if (cut.neck === "straps")
    shapes.push(
      ...both(
        tube([
          [CX + 17, 116, 1.3],
          [CX + 13.5, 85, 1.3],
        ]),
      ).map((points) => paint(points, look)),
    );
  const waist = sideSeam(176, ease, DRAPE[cut.fit]).slice(0, -2);
  const waistHalf = lerp(20 + ease, 30 + ease, DRAPE[cut.fit]);
  const flared = cut.shape === "aline" || cut.shape === "wrap";
  const [, ...skirt] = skirtSide(cut.shape, hemY, ease);
  const below: Pt[] = [
    ...waist,
    [waistHalf, 176],
    [34 + ease + (flared ? 2 : 0), 224],
    ...skirt,
    [hemHalf * 0.5, hemY + 3],
    [0, hemY + 2],
  ];
  shapes.push(
    ...(sleeved && !dropped
      ? sleevedFront(look, cut.neck, ease, below)
      : [paint(outline(cut.neck, sleeved, ease, below), look)]),
  );
  if (cut.neck === "turtle")
    shapes.push(
      paint(
        sym([[0, 70.5], ...corner(8.5, 69), ...corner(11, 88), [0, 92]]),
        look,
      ),
    );
  if (cut.neck === "collar") shapes.push(...collarFlaps(look));
  if (cut.neck === "cowl") shapes.push(...cowlFolds());
  if (dropped)
    shapes.push(...shoulderBand(look, sleeved ? SLEEVE_EASE[cut.fit] : 0));
  if (cut.boned) shapes.push(...boning(172));
  if (cut.bow) shapes.push(...bow(look, CX, 95, 13, 42));
  if (flared && cut.fit === "fitted")
    shapes.push(
      seam([
        [CX - waistHalf, 176],
        [CX, 178.5],
        [CX + waistHalf, 176],
      ]),
    );
  if (cut.shape === "bandage")
    shapes.push(
      ...bands(132, hemY, (y) =>
        y < 176
          ? at(BODY_HALF, y) + ease
          : y < 224
            ? lerp(waistHalf, 34 + ease, (y - 176) / 48)
            : legOuter(y) + 2.5 + ease * 0.6,
      ),
    );
  if (cut.shape === "wrap")
    shapes.push(
      seam([
        [CX + 1, 118],
        [CX - waistHalf + 3, 174],
      ]),
      ...wrapLines(hemHalf, hemY).map((shape) => shape),
    );
  if (cut.knit) shapes.push(...ribbing(CX - hemHalf, CX + hemHalf, hemY + 1));
  return shapes;
}

/** Done up over a shirt, with a deep V and two points at the hem. */
function waistcoatShapes(look: Paint, closure: Closure = "buttons"): Shape[] {
  const ease = 3.4;
  const double = closure === "double";
  return [
    paint(
      sym([
        ...corner(0, 142),
        ...corner(12, 84.5),
        ...corner(29, 88.8),
        [27.5, 104],
        [31 + ease, 121],
        [26 + ease, 152],
        [22.6 + ease, 172],
        ...corner(26 + ease, 192),
        ...corner(11, 206),
        ...corner(0, 194),
      ]),
      look,
    ),
    seam([
      [CX, 142],
      [CX, 194],
    ]),
    ...(closure === "none" ? [] : [148, 159, 170, 181]).flatMap((y) =>
      double
        ? [button(CX - 6, y, 1.4), button(CX + 6, y, 1.4)]
        : [button(CX + 3, y, 1.4)],
    ),
    ...both([
      [CX + 13, 172],
      [CX + 24, 170],
    ]).map((points) => seam(points)),
  ];
}

function outerShapes(
  look: Paint,
  cut: Extract<Cut, { draw: "outer" }>,
): Shape[] {
  if (cut.style === "cape")
    return [
      paint(
        sym([
          ...corner(11.5, 83.5),
          [41, 93],
          [57, 150],
          ...corner(61, 206),
          [30, 214],
          [0, 210],
        ]),
        look,
      ),
      seam([
        [CX + 2, 92],
        [CX, 150],
        [CX + 1, 210],
      ]),
    ];

  if (cut.style === "waistcoat") return waistcoatShapes(look, cut.closure);

  const ease = {
    jacket: 6,
    blazer: 4.5,
    coat: 6.5,
    puffer: 10.5,
    cardigan: 5.5,
  }[cut.style];
  const hemY = { crop: 186, hip: 228, thigh: 294, knee: 364, long: 442 }[
    cut.length
  ];
  const lapels = cut.style === "blazer" || cut.style === "coat";
  const breakY = lapels
    ? 152
    : cut.style === "cardigan"
      ? 146
      : cut.closed
        ? 104
        : 128;
  const gap = cut.closed ? 0.6 : cut.style === "puffer" ? 3.5 : 6;
  const side = sideSeam(hemY, ease, 0.85, Math.max(0, hemY - 228) * 0.05);
  const hemHalf = side[side.length - 1][0];
  const place = ([dx, y]: Pt): Pt => [CX + dx, y];
  const shoulder: Pt[] = cut.sleeves
    ? armhole(ease)
    : [
        ...corner(38, 90.5),
        [33 + ease * 0.5, 106],
        [31 + ease, 119 + ease * 0.3],
      ];
  // From the armpit down, round the hem and up the front to the neck.
  const front: Pt[] = [
    ...side,
    ...corner(gap, hemY + 1),
    [gap, Math.min(breakY + 24, hemY - 4)],
    ...corner(gap + 1.5, Math.min(breakY, hemY - 12)),
    ...corner(11.5, 83.5),
  ];
  const panel = [...shoulder, ...front].map(place);

  const shapes: Shape[] = [];
  const sleeveEase = ease * 0.72 + 1;
  if (cut.sleeves) {
    const limb = sleeve(
      "long",
      sleeveEase,
      cut.style !== "coat",
      shoulderTip(ease),
    );
    if (limb) shapes.push(...both(limb).map((points) => paint(points, look)));
  }
  // Fur frames the hood, or lies at the collar and cuffs.
  const trim: Paint | null = cut.trim ? FUR_TRIM : null;
  if (cut.hood && trim)
    shapes.push(
      ...both([
        ...corner(CX + 7, 88),
        [CX + 20, 66],
        [CX + 34, 82],
        ...corner(CX + 20, 103),
      ]).map((points) => paint(points, trim)),
    );
  if (cut.hood) shapes.push(...hoodShapes(look));
  if (cut.sleeves && look.material !== "fur")
    shapes.push(
      ...both(panel).map((points) => paint(points, look, { line: "none" })),
      ...both(shoulder.slice(-PAST_TIP).map(place)).map((points) =>
        seam(points),
      ),
      ...both(
        [
          shoulder[shoulder.length - 1],
          ...front,
          ...shoulder.slice(0, -PAST_TIP + 1),
        ].map(place),
      ).map((points) => seam(points, INKED)),
    );
  else shapes.push(...both(panel).map((points) => paint(points, look)));

  if (trim && !cut.hood) {
    const [from, to] = [arm(1.82), arm(2.08)];
    shapes.push(
      ...both([
        ...corner(CX + 8.6, 81),
        [CX + 22, 84],
        [CX + 27, 96],
        [CX + 19, 114],
        ...corner(CX + gap + 3, 128),
        [CX + 8, 104],
      ]).map((points) => paint(points, trim)),
      ...(cut.sleeves
        ? both(
            tube([
              [from[0], from[1], from[2] + sleeveEase + 1.5],
              [to[0], to[1], to[2] + sleeveEase + 2],
            ]),
          ).map((points) => paint(points, trim))
        : []),
    );
  } else if (lapels)
    shapes.push(
      ...both([
        ...corner(CX + 11.5, 83.5),
        ...corner(CX + 25, 104),
        ...corner(CX + 19.5, 109),
        ...corner(CX + gap + 1.5, breakY),
      ]).map((points) => paint(points, look)),
    );
  if (cut.style === "jacket" && !cut.hood && !trim)
    shapes.push(...collarFlaps(look));
  if (cut.style === "puffer") {
    for (let y = 132; y < hemY - 12; y += 24) {
      const half = at(
        [
          [119, 31 + ease],
          [hemY, hemHalf],
        ],
        y,
      );
      shapes.push(
        ...both([
          [CX + gap, y + 2],
          [CX + (gap + half) / 2, y + 3.5],
          [CX + half, y],
        ]).map((points) => seam(points)),
      );
    }
    if (cut.sleeves)
      for (const t of [0.45, 0.9, 1.35, 1.8])
        shapes.push(
          ...both(sleeveBand(t, sleeveEase)).map((points) => seam(points)),
        );
  }
  if (cut.style === "cardigan")
    shapes.push(...ribbing(CX + gap, CX + hemHalf, hemY));
  const closure: Closure =
    cut.closure ??
    (cut.style === "cardigan" || (cut.closed && lapels) ? "buttons" : "none");
  const fastenFrom = Math.min(breakY, hemY - 12);
  const fastenTo = Math.min(hemY - 8, 262);
  if (closure === "buttons")
    for (let y = fastenFrom + 12; y < fastenTo; y += 22)
      shapes.push(
        cut.closed ? button(CX, y, 1.6) : button(CX + gap + 3, y, 1.2),
      );
  if (closure === "double")
    for (let y = fastenFrom + 12; y < fastenTo; y += 24)
      shapes.push(
        ...(cut.closed
          ? [button(CX - 7, y, 1.5), button(CX + 7, y, 1.5)]
          : [button(CX + gap + 4, y, 1.4), button(CX + gap + 13, y, 1.4)]),
      );
  if (closure === "zip")
    shapes.push(
      ...(cut.closed
        ? zipLine(fastenFrom, hemY)
        : both([
            [CX + gap + 2.4, fastenFrom + 8],
            [CX + gap + 2.2, hemY - 1],
          ]).map((points) => seam(points))),
    );
  if (cut.belted) {
    const half = at(
      [
        [119, 31 + ease],
        [hemY, hemHalf],
      ],
      178,
    );
    shapes.push(
      paint(
        sym([
          ...corner(0, 174),
          ...corner(half, 173),
          ...corner(half, 181),
          ...corner(0, 182),
        ]),
        look,
      ),
      paint(
        [
          ...corner(CX + 4, 181),
          ...corner(CX + 9, 181),
          ...corner(CX + 13, 214),
          ...corner(CX + 7, 216),
        ],
        look,
      ),
    );
  }
  return shapes;
}

const BOOT_FOOT: Pt[] = [
  [139.5, 490],
  [139, 505],
  [136.5, 517],
  [132.5, 522],
  [128.5, 517],
  [126, 505],
  [124, 490],
];

function boot(topY: number, extra: number): Pt[] {
  const ys = [topY, ...[362, 400, 440].filter((y) => y > topY + 14), 468];
  const ribs = ys.map((y) => legRib(y, y === topY ? extra + 1 : extra));
  return [
    ...corner(ribs[0][0] - ribs[0][2], topY),
    ...corner(ribs[0][0] + ribs[0][2], topY),
    ...ribs.slice(1).map(([x, y, half]) => [x + Math.max(half, 7), y] as const),
    ...BOOT_FOOT,
    ...ribs
      .slice(1)
      .reverse()
      .map(([x, y, half]) => [x - Math.max(half, 7), y] as const),
  ];
}

/** A straight-sided boot on a thick sole: hiking, snow and rain boots. */
function sturdyBoot(topY: number): { shaft: Pt[]; tread: Pt[] } {
  return {
    shaft: [
      ...corner(120.5, topY),
      ...corner(141.5, topY),
      [142.5, 490],
      [143.5, 510],
      ...corner(142, 516),
      ...corner(120, 516),
      [118.5, 510],
      [119.5, 490],
    ],
    tread: [
      ...corner(119, 515),
      ...corner(143, 515),
      ...corner(143.5, 522),
      ...corner(118.5, 522),
    ],
  };
}

function shoeShapes(
  look: Paint,
  cut: Extract<Cut, { draw: "shoes" }>,
): Shape[] {
  const sole = { color: "#f7f3ea", colorKnown: true };
  const dark = { color: "#3a322d", colorKnown: true };
  const cork = { color: "#d8c3a0", colorKnown: true };
  const pair = (points: readonly Pt[], wash: Paint = look) =>
    both(points).map((side) => paint(side, wash));
  const lines = (points: readonly Pt[]) =>
    both(points).map((side) => seam(side));
  const straps = (points: readonly Pt[], width = 2.4) =>
    both(points).map((side) =>
      seam(side, { stroke: look.color, strokeWidth: width, line: "none" }),
    );
  /** A line across the leg at a height, for a cuff or a band. */
  const across = (y: number, extra: number): Pt[] => {
    const [x, , half] = legRib(y, extra);
    return [
      [x - half, y],
      [x + half, y + 0.8],
    ];
  };
  const flat: Pt[] = [
    ...corner(126.4, 502),
    ...corner(137.2, 502),
    [138.2, 511],
    [135.6, 518.5],
    [132, 522],
    [128.6, 518.5],
    [126.4, 511],
  ];
  const pointed: Pt[] = [
    ...corner(126.8, 498),
    ...corner(136.6, 498),
    [137.8, 508],
    [135.2, 518],
    [132, 524],
    [128.8, 518],
    [126.6, 508],
  ];
  switch (cut.style) {
    case "otk":
      return [...pair(boot(336, 2.6)), ...lines(across(345, 3.4))];
    case "knee":
      return pair(boot(378, 2.5));
    case "ankle":
      return pair(boot(454, 2.5));
    case "chelsea": {
      const x = legRib(460)[0];
      return [
        ...pair(boot(452, 2.5)),
        ...pair(
          [
            ...corner(x - 2, 455),
            ...corner(x + 2, 455),
            ...corner(x + 3.4, 472),
            ...corner(x - 3.4, 472),
          ],
          dark,
        ),
      ];
    }
    case "cowboy": {
      const topY = 414;
      const [first, , third, ...rest] = boot(topY, 3.2);
      const x = (first[0] + third[0]) / 2;
      // The top dips to a point at the front, and the shaft is stitched.
      return [
        ...pair([first, first, [x, topY + 8], third, third, ...rest.slice(1)]),
        ...lines([
          [x - 6, 428],
          [x, 446],
          [x + 6, 428],
        ]),
        ...lines([
          [x - 6.5, 440],
          [x, 458],
          [x + 6.5, 440],
        ]),
      ];
    }
    case "rain": {
      const { shaft, tread } = sturdyBoot(408);
      return [
        ...pair(shaft),
        ...pair(tread, dark),
        ...lines([
          [121, 417],
          [141, 417],
        ]),
      ];
    }
    case "snow":
    case "chunky": {
      const topY = cut.style === "snow" ? 426 : 444;
      const { shaft, tread } = sturdyBoot(topY);
      const cuff: Pt[] = [
        ...corner(119, topY - 3),
        ...corner(143, topY - 3),
        ...corner(143, topY + 8),
        ...corner(119, topY + 8),
      ];
      return [
        ...pair(shaft),
        ...pair(tread, dark),
        ...(cut.style === "snow"
          ? pair(cuff, { ...sole, material: "fuzzy" })
          : [470, 482, 494].flatMap((y) =>
              lines([
                [127, y],
                [135, y - 1],
              ]),
            )),
      ];
    }
    case "sneakers":
    case "hightops": {
      const topY = cut.style === "hightops" ? 462 : 484;
      const upper: Pt[] = [
        ...corner(124.5, topY),
        ...corner(137.5, topY),
        [140.5, 504],
        ...corner(141, 515),
        ...corner(121.5, 515),
        [122, 504],
      ];
      const tread: Pt[] = [
        ...corner(121, 514),
        ...corner(141.5, 514),
        [141, 521.5],
        [121.5, 521.5],
      ];
      const laces =
        cut.style === "hightops" ? [470, 477, 484, 491, 498] : [491, 497, 503];
      return [
        ...pair(upper),
        ...pair(tread, sole),
        ...laces.flatMap((y) =>
          lines([
            [127.5, y],
            [134.5, y],
          ]),
        ),
      ];
    }
    case "heels":
    case "kitten": {
      // The heel itself, seen past the outside of the foot.
      const low = cut.style === "kitten" ? 521 : 528;
      return [
        ...pair(
          [
            ...corner(135.8, 508),
            ...corner(139.6, 511),
            ...corner(138.8, low),
            ...corner(137.4, low),
          ],
          dark,
        ),
        ...pair(pointed),
      ];
    }
    case "block":
      return [
        ...pair(
          [
            ...corner(126.4, 514),
            ...corner(137.6, 514),
            ...corner(137.2, 524),
            ...corner(126.8, 524),
          ],
          dark,
        ),
        ...pair(pointed),
      ];
    case "slingbacks":
      return [
        ...pair([
          ...corner(126.4, 507),
          ...corner(137.4, 507),
          [137.2, 512],
          [135, 519],
          [132, 524.5],
          [129, 519],
          [126.8, 512],
        ]),
        ...straps(across(490, 0.8), 1.6),
      ];
    case "ski": {
      const { shaft, tread } = sturdyBoot(412);
      return [
        ...pair(shaft),
        ...pair(tread, dark),
        ...pair(
          [
            ...corner(119.6, 410),
            ...corner(142.4, 410),
            ...corner(142.4, 417),
            ...corner(119.6, 417),
          ],
          dark,
        ),
        ...[432, 456, 482, 500].flatMap((y) =>
          pair(
            [
              ...corner(123, y),
              ...corner(141, y - 1),
              ...corner(141, y + 4),
              ...corner(123, y + 5),
            ],
            METAL,
          ),
        ),
      ];
    }
    case "skates": {
      const { shaft } = sturdyBoot(438);
      return [
        ...pair(
          [
            ...corner(129.6, 514),
            ...corner(132.4, 514),
            ...corner(132, 529),
            ...corner(130, 529),
          ],
          METAL,
        ),
        ...pair(shaft),
        ...[450, 462, 474, 486, 498].flatMap((y) =>
          lines([
            [127, y],
            [135, y - 1],
          ]),
        ),
      ];
    }
    case "flipflops":
      return [
        ...pair([
          [126.6, 514],
          [137.6, 514],
          [135.4, 523.4],
          [129, 523.4],
        ]),
        ...straps(
          [
            [126.6, 508],
            [131, 515],
            [132, 518],
          ],
          1.9,
        ),
        ...straps(
          [
            [138, 507],
            [133.6, 514],
            [132, 518],
          ],
          1.9,
        ),
      ];
    case "wedges":
    case "platforms":
      return [
        ...pair([
          ...corner(126.6, 497),
          ...corner(137, 497),
          [138.4, 508],
          ...corner(138.2, 516),
          ...corner(125.8, 516),
          [126.2, 508],
        ]),
        ...pair(
          [
            ...corner(125.4, 515),
            ...corner(138.6, 515),
            [138.2, 524.5],
            [126, 524.5],
          ],
          cork,
        ),
      ];
    case "strappy":
      return [
        ...pair([
          [128, 517],
          [136, 517],
          [134.2, 524],
          [130, 524],
        ]),
        ...straps(across(487, 0.6), 1.7),
        ...straps(
          [
            [127, 511],
            [137.2, 512],
          ],
          1.7,
        ),
      ];
    case "sandals":
      return [
        ...pair([
          [127, 516],
          [136.5, 516],
          [134, 523],
          [130, 523],
        ]),
        ...[490, 506].flatMap((y) =>
          straps([
            [126.4, y],
            [137.6, y + 1],
          ]),
        ),
      ];
    case "mules":
      return pair([
        ...corner(125.8, 499),
        ...corner(138.2, 499),
        [139.2, 512],
        [136.6, 520.5],
        [132, 522.6],
        [127.4, 520.5],
        [125.2, 512],
      ]);
    case "slippers":
      return [
        ...pair([
          ...corner(125, 500),
          ...corner(139, 500),
          [140, 512],
          [137, 520.5],
          [132, 523],
          [127, 520.5],
          [124.4, 512],
        ]),
        ...pair(
          [
            ...corner(124.4, 496.5),
            ...corner(139.6, 496.5),
            ...corner(139.6, 503.5),
            ...corner(124.4, 503.5),
          ],
          { ...sole, material: "fuzzy" },
        ),
      ];
    case "oxfords":
      return [
        ...pair([
          ...corner(125.4, 492),
          ...corner(138, 492),
          [139.8, 506],
          [137, 517],
          [132, 521],
          [127, 517],
          [123.8, 506],
        ]),
        ...[497, 501.5, 506].flatMap((y) =>
          lines([
            [129, y],
            [134.6, y],
          ]),
        ),
        ...lines([
          [125.6, 511.4],
          [131.8, 513.4],
          [138.4, 511.4],
        ]),
      ];
    case "loafers":
      return [
        ...pair([
          ...corner(126.2, 497),
          ...corner(137.4, 497),
          [138.6, 510],
          [135.8, 518.8],
          [132, 522],
          [128.4, 518.8],
          [126, 510],
        ]),
        ...lines([
          [127, 503.5],
          [137, 503.5],
        ]),
        ...lines([
          [127, 507.5],
          [137, 507.5],
        ]),
      ];
    case "maryjanes":
      return [
        ...pair(flat),
        ...straps(
          [
            [126.6, 493.5],
            [137.6, 494.5],
          ],
          2,
        ),
      ];
    default:
      return [
        ...pair(flat),
        ...lines([
          [127.5, 507],
          [136.5, 507],
        ]),
      ];
  }
}

function bagShapes(look: Paint, cut: Extract<Cut, { draw: "bag" }>): Shape[] {
  const strap = (points: Pt[], width = 2.2): Shape =>
    seam(points, { stroke: look.color, strokeWidth: width, line: "none" });
  const outline = (points: Pt[]) => seam(points, { opacity: 0.55 });
  switch (cut.style) {
    case "crossbody": {
      const line: Pt[] = [
        [CX - 31, 91],
        [CX + 6, 158],
        [CX + 41, 224],
      ];
      return [
        strap(line, 2.6),
        outline(line),
        paint(
          [
            [150, 222],
            [178, 221],
            [181, 226],
            [181, 244],
            [177, 249],
            [151, 249],
            [147, 244],
            [147, 227],
          ],
          look,
        ),
        seam([
          [148, 231],
          [164, 237],
          [180, 231],
        ]),
      ];
    }
    case "beltbag": {
      const belt: Pt[] = [
        [CX - 27, 185],
        [CX, 191],
        [CX + 28, 186],
      ];
      return [
        strap(belt, 2.6),
        outline(belt),
        paint(
          [
            [CX - 7, 187],
            [CX + 22, 185.5],
            [CX + 26, 190],
            [CX + 24.5, 201],
            [CX - 4, 203],
            [CX - 9, 196],
          ],
          look,
        ),
        seam([
          [CX - 5, 192],
          [CX + 9, 193.5],
          [CX + 23, 191],
        ]),
      ];
    }
    case "tophandle":
    case "duffel": {
      // Carried in the hand, so it hangs below the wrist.
      const big = cut.style === "duffel";
      const [left, right, top, bottom] = big
        ? [152, 208, 306, 342]
        : [159, 193, 302, 332];
      const handle: Pt[] = [
        [left + (big ? 14 : 8), top],
        [(left + right) / 2, top - (big ? 15 : 17)],
        [right - (big ? 14 : 8), top],
      ];
      return [
        strap(handle, 2.2),
        outline(handle),
        paint(
          big
            ? [
                [left + 6, top],
                [right - 6, top],
                [right, top + 10],
                [right, bottom - 9],
                [right - 6, bottom],
                [left + 6, bottom],
                [left, bottom - 9],
                [left, top + 10],
              ]
            : [
                ...corner(left + 2, top),
                ...corner(right - 2, top),
                [right, top + 12],
                ...corner(right - 1, bottom),
                ...corner(left + 1, bottom),
                [left, top + 12],
              ],
          look,
        ),
        ...(big
          ? [
              seam([
                [left + 3, top + 7],
                [right - 3, top + 7],
              ]),
              seam([
                [left + 12, top + 1],
                [left + 11, bottom - 1],
              ]),
              seam([
                [right - 12, top + 1],
                [right - 11, bottom - 1],
              ]),
            ]
          : [
              seam([
                [left + 1, top + 11],
                [(left + right) / 2, top + 14],
                [right - 1, top + 11],
              ]),
              {
                d: circle((left + right) / 2, top + 14.5, 1.3),
                fill: "#c9a24d",
                line: "detail" as const,
              },
            ]),
      ];
    }
    case "backpack":
      return both(
        tube([
          [CX + 25, 87, 3],
          [CX + 29, 122, 3],
          [CX + 28, 156, 2.6],
        ]),
      ).map((points) => paint(points, look));
    case "clutch":
      return [
        paint(
          [
            ...corner(161, 276),
            ...corner(193, 271),
            ...corner(195, 288),
            ...corner(163, 293),
          ],
          look,
        ),
        seam([
          [162, 281],
          [194, 276],
        ]),
      ];
    default: {
      const big = cut.style === "tote";
      const small = cut.style === "mini";
      const bucket = cut.style === "bucket";
      const top = big ? 204 : small ? 206 : 198;
      const loop: Pt[] = [
        [CX + 49, 100],
        [CX + 58, 150],
        [big ? 196 : 188, top],
      ];
      const inner: Pt[] = [
        [CX + 43, 98],
        [CX + 47, 150],
        [big ? 166 : 168, top],
      ];
      return [
        strap(loop),
        strap(inner),
        paint(
          big
            ? [
                ...corner(160, top),
                ...corner(201, top),
                [204, 240],
                ...corner(203, 264),
                ...corner(158, 264),
                [157, 240],
              ]
            : small
              ? [
                  [169, top],
                  [187, top],
                  [190, top + 5],
                  [190, top + 14],
                  [187, top + 18],
                  [169, top + 18],
                  [166, top + 14],
                  [166, top + 5],
                ]
              : bucket
                ? [
                    ...corner(165, top),
                    ...corner(191, top),
                    [196, top + 16],
                    [198, top + 38],
                    [192, top + 46],
                    [164, top + 46],
                    [158, top + 38],
                    [160, top + 16],
                  ]
                : [
                    [164, top],
                    [192, top],
                    [196, top + 8],
                    [197, top + 30],
                    [192, top + 38],
                    [164, top + 38],
                    [159, top + 30],
                    [160, top + 8],
                  ],
          look,
        ),
        ...(big
          ? []
          : small
            ? [
                seam([
                  [166.5, top + 6],
                  [178, top + 9.5],
                  [189.5, top + 6],
                ]),
              ]
            : bucket
              ? [
                  seam([
                    [162, top + 9],
                    [178, top + 12],
                    [194, top + 9],
                  ]),
                  seam([
                    [176, top + 12],
                    [174, top + 24],
                  ]),
                  seam([
                    [180, top + 12],
                    [183, top + 23],
                  ]),
                ]
              : [
                  seam([
                    [160, top + 12],
                    [178, top + 17],
                    [196, top + 12],
                  ]),
                ]),
      ];
    }
  }
}

const isCovering = (style: string): style is CoveringStyle =>
  style in HEAD_COVERINGS;

/** Hair worn high has to come down to fit under a hat. */
const UNDER_A_HAT: Partial<Record<Hair["style"], Hair["style"]>> = {
  bun: "low-bun",
  "top-knot": "low-bun",
  "space-buns": "low-bun",
  "half-up": "long",
  afro: "curly",
};
function hairShapes(hair: Hair): { back: Shape[]; front: Shape[] } {
  const tint = { color: hair.color, colorKnown: true };
  const extra = extraHair(hair.style);
  if (extra)
    return {
      back: traced(extra.back, tint),
      front: traced(extra.front, tint, extra.lines),
    };
  const cap = paint(
    sym([
      [0, 11.5],
      [13.5, 13.5],
      [20.5, 29],
      [20, 47],
      [16.5, 40],
      [11, 27],
      [0, 23.5],
    ]),
    tint,
  );
  const part = seam([
    [CX, 12],
    [CX - 1, 24],
  ]);
  switch (hair.style) {
    case "bun":
      return {
        back: [{ d: circle(CX, 6, 9.5), fill: hair.color }],
        front: [cap, part],
      };
    case "short":
      return { back: [], front: [cap] };
    case "bob":
      return {
        back: [
          paint(
            sym([
              [0, 11],
              [15, 13],
              [23, 32],
              [25, 62],
              ...corner(22, 79),
              [0, 76],
            ]),
            tint,
          ),
        ],
        front: [cap, part],
      };
    case "ponytail":
      return {
        back: [
          paint(
            [
              [CX + 10, 20],
              [CX + 25, 27],
              [CX + 32, 58],
              [CX + 32, 104],
              [CX + 26, 134],
              [CX + 23, 100],
              [CX + 19, 58],
              [CX + 14, 36],
            ],
            tint,
          ),
        ],
        front: [cap],
      };
    case "braids": {
      const braid = tube([
        [CX + 18, 44, 4.5],
        [CX + 21, 84, 4.8],
        [CX + 22, 126, 4.2],
        [CX + 21, 158, 2],
      ]);
      return {
        back: [],
        front: [
          cap,
          part,
          ...both(braid).map((points) => paint(points, tint)),
          ...[60, 76, 92, 108, 124, 140].flatMap((y) =>
            both([
              [CX + 17, y],
              [CX + 25.5, y + 6],
            ]).map((points) => seam(points)),
          ),
        ],
      };
    }
    case "curly":
      return {
        back: [
          paint(
            sym([
              [0, 7],
              [14, 8],
              [26, 20],
              [33, 40],
              [30, 58],
              [36, 78],
              [31, 98],
              [35, 118],
              [26, 136],
              [14, 132],
              [0, 126],
            ]),
            tint,
          ),
        ],
        front: [cap, part],
      };
    default:
      return {
        back: [
          paint(
            sym([
              [0, 11],
              [15, 13],
              [23, 32],
              [25.5, 66],
              [29, 108],
              [26, 146],
              [13, 154],
              [0, 148],
            ]),
            tint,
          ),
        ],
        front: [
          cap,
          part,
          ...both([
            [CX + 17, 44],
            [CX + 23, 74],
            [CX + 27, 112],
            [CX + 24, 146],
            [CX + 16.5, 150],
            [CX + 19, 112],
            [CX + 17.5, 76],
          ]).map((points) => paint(points, tint)),
        ],
      };
  }
}

function face(skin: string, lips?: string): Shape[] {
  // Dark ink would vanish on deep skin, so its lines are a lighter brown.
  const lines: Partial<Shape> = isDeep(skin)
    ? { line: "none", stroke: "#b98a6c", strokeWidth: 0.9 }
    : {};
  return [
    ...both([
      [CX + 4.5, 42.5],
      [CX + 8.5, 41],
      [CX + 12, 42.8],
    ]).map((points) => seam(points, lines)),
    {
      d: path([
        [CX - 4, 57.2],
        [CX, 56.2],
        [CX + 4, 57.2],
        [CX, 59.6],
      ]),
      fill: lips ?? "#c9716f",
      line: "none",
      opacity: lips ? 1 : 0.7,
    },
  ];
}

// ---------------------------------------------------------------------------
// Underneath
// ---------------------------------------------------------------------------

/** How far out the body's side is at a height, with a hair to spare. */
const hug = (y: number) => at(BODY_HALF, y) + 0.8;

function braShapes(look: Paint, cut: Extract<Cut, { draw: "bra" }>): Shape[] {
  const shapes: Shape[] = [];
  if (cut.straps)
    shapes.push(
      ...both(
        tube([
          [CX + 16, 110, 1.1],
          [CX + 16.5, 85.5, 1.1],
        ]),
      ).map((points) => paint(points, look)),
    );
  shapes.push(
    paint(
      sym([
        [0, 120.5],
        [6, 112.5],
        [16, 109],
        [26, 112.5],
        ...corner(hug(120), 119.5),
        [hug(131) - 0.5, 131],
        [0, 133.5],
      ]),
      look,
    ),
    ...both([
      [CX + 2.5, 127.5],
      [CX + 16, 130],
      [CX + 29, 126.5],
    ]).map((points) => seam(points)),
  );
  return shapes;
}

function briefsShapes(
  look: Paint,
  cut: Extract<Cut, { draw: "briefs" }>,
): Shape[] {
  if (cut.rise === "boxer")
    return [
      paint(
        sym([
          [0, 205],
          ...corner(hug(204), 204),
          [hug(224) + 1, 224],
          ...corner(35, 279),
          ...corner(2.4, 280),
          ...corner(0, 260),
        ]),
        look,
      ),
      seam([
        [CX - hug(204), 210.5],
        [CX, 212],
        [CX + hug(204), 210.5],
      ]),
      seam([
        [CX, 212],
        [CX, 240],
      ]),
    ];
  const top = cut.rise === "high" ? 184 : 212;
  const sides: Pt[] = [200, 224]
    .filter((y) => y > top + 6)
    .map((y) => [hug(y), y] as const);
  return [
    paint(
      sym([
        [0, top + 1.5],
        ...corner(hug(top), top),
        ...sides,
        ...corner(hug(238), 238),
        [22, 247],
        [9, 254.5],
        [0, 258.5],
      ]),
      look,
    ),
    seam([
      [CX - hug(top) + 1, top + 4],
      [CX, top + 5.5],
      [CX + hug(top) - 1, top + 4],
    ]),
  ];
}

/** A band at the hips, and the straps that hold stockings up. */
function garterShapes(look: Paint): Shape[] {
  return [
    ...[14, 29].flatMap((dx) =>
      both(
        tube([
          [CX + dx, 210, 1.2],
          [CX + dx + 1, 262, 1.2],
        ]),
      ).map((points) => paint(points, look)),
    ),
    paint(
      sym([
        [0, 192],
        ...corner(hug(190), 190),
        [hug(204), 204],
        ...corner(hug(214), 214),
        [16, 217],
        [0, 211],
      ]),
      look,
    ),
  ];
}

const HOSE_TOP: Record<HoseHeight, number> = {
  ankle: 466,
  crew: 436,
  knee: 372,
  thigh: 292,
  waist: 250,
};
/** How much skin shows through: least through wool, most through a net. */
const HOSE_WEIGHT: Partial<Record<Material, number>> = {
  net: 0.12,
  lace: 0.4,
  sheer: 0.7,
};
const HEAVY = /opaque|fleece|wool|thermal|knit|winter|warm|cable/;

function hoseShapes(
  look: Look & Extract<Cut, { draw: "tights" | "socks" }>,
): Shape[] {
  const socks = look.draw === "socks";
  const topY = HOSE_TOP[look.height];
  const extra = socks ? 1.6 : 0.5;
  const opacity = socks
    ? undefined
    : HEAVY.test(look.name.toLowerCase())
      ? 0.95
      : ((look.material && HOSE_WEIGHT[look.material]) ?? 0.92);
  const [x, , half] = legRib(topY + 7, extra);
  return [
    ...both(legAndFoot(topY, extra)).map((points) =>
      paint(points, look, { opacity }),
    ),
    // A band where it ends on the leg.
    ...(look.height === "waist"
      ? []
      : both([
          [x - half, topY + 7],
          [x + half, topY + 7.6],
        ]).map((points) => seam(points))),
  ];
}

/** The top half of a bikini. */
function bikiniTop(look: Paint, neck: Neck): Shape[] {
  if (neck === "sweetheart")
    return braShapes(look, { draw: "bra", straps: true });
  if (neck !== "straps" && neck !== "halter")
    return [
      paint(
        outline(neck, false, 0.8, [...corner(hug(133), 133), [0, 135.5]]),
        look,
      ),
    ];
  // Two triangles on a string.
  return [
    ...thinStraps(look, 14.5, 110, neck === "halter" ? 7 : 13.5),
    paint(
      sym([
        [0, 129.5],
        ...corner(hug(130), 129),
        ...corner(hug(132), 131.8),
        [0, 132.4],
      ]),
      look,
    ),
    ...both([
      ...corner(CX + 2, 132),
      [CX + 7.5, 119],
      ...corner(CX + 14.5, 107),
      [CX + 24, 119.5],
      ...corner(CX + 29, 132),
      [CX + 15.5, 135],
    ]).map((points) => paint(points, look)),
  ];
}

function bikiniBottoms(look: Paint, rise: "low" | "high"): Shape[] {
  const top = rise === "high" ? 180 : 213;
  return [
    paint(
      sym([
        [0, top + 2],
        ...corner(hug(top), top),
        ...(rise === "high" ? [[hug(202), 202] as const] : []),
        ...corner(hug(223), 223),
        [22, 238],
        [9.5, 252],
        [0, 258.5],
      ]),
      look,
    ),
  ];
}

function swimShapes(look: Paint, cut: Extract<Cut, { draw: "swim" }>): Shape[] {
  if (cut.style !== "onepiece")
    return [
      ...(cut.style === "top" ? [] : bikiniBottoms(look, cut.rise)),
      ...(cut.style === "bottoms" ? [] : bikiniTop(look, cut.neck)),
    ];
  return [
    ...(cut.neck === "straps" ? thinStraps(look) : []),
    paint(outline(cut.neck, false, 0.8, LEOTARD), look),
  ];
}

/** The two halves of a set, the lower one first. */
export function halvesOf(
  look: Look & Extract<Cut, { draw: "set" }>,
): [Look, Look] {
  const { name, color, colorKnown, print, material } = look;
  const shared = { name, color, colorKnown, print, material };
  const knit = material === "knit" || material === "cable";
  return [
    look.bottom === "skirt"
      ? { ...shared, draw: "skirt", shape: "aline", length: "knee" }
      : {
          ...shared,
          draw: "pants",
          leg: look.leg,
          length: look.bottom === "shorts" ? "short" : "full",
          denim: false,
          finish: "none",
        },
    {
      ...shared,
      draw: "top",
      neck: look.neck,
      sleeve: look.sleeve,
      fit: look.fit,
      length: "hip",
      knit,
      hood: false,
      closure: look.buttons ? "buttons" : "none",
    },
  ];
}

function setShapes(look: Look & Extract<Cut, { draw: "set" }>): Shape[] {
  return halvesOf(look).flatMap((half) =>
    half.draw === "pants"
      ? pantsShapes(half, half)
      : half.draw === "skirt"
        ? skirtShapes(half, half)
        : half.draw === "top"
          ? topShapes(half, half)
          : [],
  );
}

function shapewearShapes(
  look: Paint,
  cut: Extract<Cut, { draw: "shapewear" }>,
): Shape[] {
  if (cut.style === "bodysuit")
    return [
      ...briefsShapes(look, { draw: "briefs", rise: "low" }),
      ...topShapes(look, {
        draw: "top",
        neck: "scoop",
        sleeve: "none",
        fit: "fitted",
        length: "hip",
        knit: false,
        hood: false,
        closure: "none",
      }),
    ];
  return [
    ...pantsShapes(look, {
      leg: "skinny",
      length: "short",
      denim: false,
      finish: "none",
    }),
    paint(
      sym([
        [0, 139],
        ...corner(hug(138), 138),
        [hug(152), 152],
        ...corner(hug(173), 173),
        [0, 174.5],
      ]),
      look,
    ),
  ];
}

// ---------------------------------------------------------------------------
// Putting it together
// ---------------------------------------------------------------------------

/** What can be seen of shoes under a hem: nothing shows between the legs. */
function below(hemY: number, shapes: Shape[]): Shape[] {
  return shapes.flatMap((shape) => {
    let lowest = 0;
    const d = shape.d.replace(
      /(-?[\d.]+)([ ,])(-?[\d.]+)/g,
      (_, x, between, y) => {
        lowest = Math.max(lowest, Number(y));
        return `${x}${between}${Math.max(Number(y), hemY)}`;
      },
    );
    return lowest > hemY ? [{ ...shape, d }] : [];
  });
}

const TALL_BOOTS = new Set([
  "ski",
  "skates",
  "otk",
  "knee",
  "cowboy",
  "rain",
  "snow",
  "chunky",
  "chelsea",
  "ankle",
]);
/**
 * Never drawn on her, only flat in the closet and the bag. `layer: "under"`
 * is for that small picture.
 */
export const UNDER_ONLY: ReadonlySet<Cut["draw"]> = new Set([
  "bra",
  "briefs",
  "garter",
  "shapewear",
]);
/** What goes over what, among the layers: a waistcoat under any jacket. */
const OUTER_ORDER = [
  "waistcoat",
  "cardigan",
  "blazer",
  "jacket",
  "puffer",
  "coat",
  "cape",
];

// How much wider than the drawn figure each build is, as [height, times].
const BUILDS: Record<Exclude<Build, "regular" | keyof typeof FRAMES>, Pt[]> = {
  slim: [
    [70, 1],
    [92, 0.97],
    [130, 0.94],
    [176, 0.9],
    [224, 0.92],
    [300, 0.9],
    [362, 0.93],
    [478, 0.97],
    [500, 1],
  ],
  curvy: [
    [70, 1],
    [92, 1.03],
    [130, 1.07],
    [176, 1.03],
    [224, 1.12],
    [300, 1.12],
    [362, 1.05],
    [478, 1],
  ],
  full: [
    [70, 1],
    [92, 1.08],
    [130, 1.16],
    [176, 1.22],
    [224, 1.24],
    [300, 1.2],
    [362, 1.12],
    [478, 1.05],
    [500, 1.02],
  ],
};

/** How far from the centre line a build puts a point drawn at a distance. */
function outOn(build: Exclude<Build, "regular">) {
  return (from: number, y: number) =>
    build in FRAMES
      ? frameOut(FRAMES[build as keyof typeof FRAMES], from, y)
      : from * at(BUILDS[build as keyof typeof BUILDS], y);
}

/** Moves a path's points out from the centre line, by how high they are. */
function widen(d: string, move: (from: number, y: number) => number): string {
  const out = (x: number, y: number) => CX + move(x - CX, y);
  // A circle is placed by its left edge: move its centre, so it stays round.
  const circled = /^M([-\d.]+) ([-\d.]+)a([\d.]+)(.*)$/.exec(d);
  if (circled) {
    const [x, y, r] = circled.slice(1, 4).map(Number);
    return `M${round(out(x + r, y) - r)} ${y}a${r}${circled[4]}`;
  }
  return d.replace(
    /([-\d.]+) ([-\d.]+)/g,
    (_, x: string, y: string) => `${round(out(Number(x), Number(y)))} ${y}`,
  );
}

/** Draws the figure wearing these looks, as shapes listed back to front. */
export function drawFigure(
  looks: readonly Look[],
  {
    skin = SKIN_TONES[0],
    build = "regular",
    hair,
    lips,
    layer = "outfit",
  }: FigureOptions = {},
): Shape[] {
  const shown = looks.filter((look) =>
    layer === "under" ? look.under : !UNDER_ONLY.has(look.draw),
  );
  const of = <D extends Cut["draw"]>(draw: D) =>
    shown.filter(
      (look): look is Look & Extract<Cut, { draw: D }> => look.draw === draw,
    );
  // Every shape of a piece carries the piece's place in `looks`.
  const mark = (look: Look, shapes: Shape[]): Shape[] => {
    const piece = looks.indexOf(look);
    return shapes.map((shape) => ({ ...shape, piece }));
  };
  // Looser tops go over closer-fitting ones.
  const tops = of("top").sort((a, b) => EASE[a.fit] - EASE[b.fit]);
  // A sweater goes over a shirt and its tie, and the collar comes out on top.
  const shirts = tops.filter((look) => look.neck === "collar");
  const pulledOver = tops.filter(
    (look) => look.knit && shirts.length > 0 && !shirts.includes(look),
  );
  const collarsOut = pulledOver.some(({ neck }) => neck !== "turtle")
    ? shirts
    : [];
  const next = tops.filter((look) => !pulledOver.includes(look));
  const bottoms = of("pants");
  const tucked = bottoms.length + of("skirt").length > 0;
  const onItsOwn =
    tucked && tops.length + of("dress").length + of("set").length === 0;
  const shoes = of("shoes");
  // Boots go over slim trousers and under loose ones.
  const looseHem = bottoms.find(
    (look) =>
      look.leg !== "skinny" &&
      (look.length === "full" || look.length === "cropped"),
  );
  const over = (look: (typeof shoes)[number]) =>
    look.style === "knee" ||
    look.style === "otk" ||
    (TALL_BOOTS.has(look.style) && !looseHem);
  const extras = of("accessory");
  const extrasAt = (turn: Turn) =>
    extras
      .filter(({ style }) => EXTRAS[style].turn === turn)
      .flatMap((look) =>
        mark(look, EXTRAS[look.style].draw(look, look.clear ?? false)),
      );
  const wears = (styles: ReadonlySet<string>) =>
    extras.some(({ style }) => styles.has(style));
  const usual = hair ?? DEFAULT_HAIR;
  const hairParts = wears(HIDES_HAIR)
    ? { back: [], front: [] }
    : hairShapes(
        wears(ON_THE_CROWN)
          ? { ...usual, style: UNDER_A_HAT[usual.style] ?? usual.style }
          : usual,
      );
  const drawn = <D extends Look>(those: D[], draw: (look: D) => Shape[]) =>
    those.flatMap((look) => mark(look, draw(look)));

  const shapes = [
    ...hairParts.back,
    ...drawn(extras, (look) =>
      isCovering(look.style)
        ? traced(HEAD_COVERINGS[look.style].back ?? [], look)
        : [],
    ),
    ...body(skin),
    ...face(skin, lips),
    ...drawn(of("tights"), hoseShapes),
    ...drawn(of("socks"), hoseShapes),
    ...extrasAt("skin"),
    ...drawn(of("briefs"), (look) => briefsShapes(look, look)),
    ...drawn(of("garter"), garterShapes),
    ...drawn(of("bra"), (look) => braShapes(look, look)),
    ...drawn(of("shapewear"), (look) => shapewearShapes(look, look)),
    ...drawn(of("swim"), (look) => swimShapes(look, look)),
    ...drawn(
      shoes.filter((look) => !over(look)),
      (look) =>
        looseHem
          ? below(PANT_HEM[looseHem.length], shoeShapes(look, look))
          : shoeShapes(look, look),
    ),
    ...drawn(
      next.filter((look) => look.length === "waist"),
      (look) => topShapes(look, look, tucked),
    ),
    ...drawn(bottoms, (look) => pantsShapes(look, look)),
    ...drawn(of("skirt"), (look) => skirtShapes(look, look)),
    ...drawn(of("set"), setShapes),
    ...drawn(of("jumpsuit"), (look) => [
      ...pantsShapes(look, {
        leg: look.leg,
        length: look.length,
        denim: false,
        finish: "none",
      }),
      ...topShapes(look, {
        draw: "top",
        neck: look.neck,
        sleeve: look.sleeve,
        fit: "fitted",
        length: "waist",
        knit: false,
        hood: false,
        closure: "none",
      }),
    ]),
    ...drawn(
      next.filter((look) => look.length !== "waist"),
      (look) => topShapes(look, look),
    ),
    ...drawn(of("dress"), (look) => dressShapes(look, look)),
    ...extrasAt("shirt"),
    ...drawn(pulledOver, (look) => topShapes(look, look)),
    ...drawn(collarsOut, collarFlaps),
    ...extrasAt("waist"),
    ...extrasAt("shins"),
    ...drawn(shoes.filter(over), (look) => shoeShapes(look, look)),
    ...drawn(
      of("outer").sort(
        (a, b) => OUTER_ORDER.indexOf(a.style) - OUTER_ORDER.indexOf(b.style),
      ),
      // With nothing under it, it is worn done up.
      (look) => outerShapes(look, onItsOwn ? { ...look, closed: true } : look),
    ),
    ...extrasAt("over"),
    ...drawn(of("bag"), (look) => bagShapes(look, look)),
    ...extrasAt("hands"),
    ...hairParts.front,
    ...extrasAt("face"),
    ...extrasAt("head"),
    ...extrasAt("last"),
  ];
  const move = build === "regular" ? null : outOn(build);
  return shapes.map((shape) => {
    const d = move ? widen(shape.d, move) : shape.d;
    // Fur has no clean edge, whatever it is made into.
    return shape.material === "fur" && shape.fill
      ? { ...shape, d: shaggy(d) }
      : move
        ? { ...shape, d }
        : shape;
  });
}
