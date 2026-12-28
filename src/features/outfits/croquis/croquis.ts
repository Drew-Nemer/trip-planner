/**
 * A fashion-sketch figure (a "croquis") that dresses itself from plain words.
 *
 * `lookFor` reads a piece's cut, length, fit, colour and print from its name.
 * `drawFigure` turns those looks into layered SVG paths, back to front.
 * Pure functions: no React, no DOM, nothing to install.
 */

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

export type Print = "stripes" | "plaid" | "dots" | "floral" | "animal";

/** One painted path. Shapes are listed back to front. */
export type Shape = {
  d: string;
  /** Fill colour. Left out for a bare line. */
  fill?: string;
  print?: Print;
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
};

type Neck =
  | "crew"
  | "scoop"
  | "v"
  | "turtle"
  | "collar"
  | "square"
  | "straps"
  | "strapless";
type Sleeve = "none" | "short" | "elbow" | "long";
type Fit = "fitted" | "regular" | "relaxed" | "oversized";
type Leg = "skinny" | "straight" | "wide" | "flare" | "jogger";
type SkirtLength = "mini" | "knee" | "midi" | "maxi";

type Paint = { color: string; colorKnown: boolean; print?: Print };

type Cut =
  | {
      draw: "top";
      neck: Neck;
      sleeve: Sleeve;
      fit: Fit;
      length: "crop" | "waist" | "hip" | "long";
      knit: boolean;
      hood: boolean;
      buttons: boolean;
    }
  | {
      draw: "pants";
      leg: Leg;
      length: "short" | "bermuda" | "capri" | "cropped" | "full";
      denim: boolean;
    }
  | {
      draw: "skirt";
      shape: "pencil" | "aline" | "pleated";
      length: SkirtLength;
    }
  | {
      draw: "dress";
      neck: Neck;
      sleeve: Sleeve;
      fit: Fit;
      shape: "pencil" | "aline";
      length: SkirtLength;
      knit: boolean;
    }
  | {
      draw: "jumpsuit";
      neck: Neck;
      sleeve: Sleeve;
      leg: Leg;
      length: "short" | "full";
    }
  | {
      draw: "outer";
      style: "jacket" | "blazer" | "coat" | "puffer" | "cardigan" | "cape";
      sleeves: boolean;
      length: "crop" | "hip" | "thigh" | "knee" | "long";
      hood: boolean;
      belted: boolean;
      /** Done up. Outerwear is drawn open unless its name says otherwise. */
      closed: boolean;
    }
  | {
      draw: "shoes";
      style:
        | "sneakers"
        | "ankle"
        | "chunky"
        | "snow"
        | "knee"
        | "heels"
        | "sandals"
        | "flats";
    }
  | {
      draw: "bag";
      style: "crossbody" | "tote" | "clutch" | "backpack" | "shoulder";
    }
  | { draw: "tights" }
  | { draw: "socks" }
  | { draw: "bra"; straps: boolean }
  | { draw: "briefs"; rise: "low" | "high" }
  | { draw: "shapewear"; style: "bodysuit" | "shorts" }
  | {
      draw: "accessory";
      style:
        | "beanie"
        | "hat"
        | "cap"
        | "scarf"
        | "sunglasses"
        | "belt"
        | "necklace"
        | "earrings"
        | "hoops"
        | "bracelet"
        | "gloves"
        | "headband"
        | "tie";
    };

/** How one piece is drawn: its paint plus its cut. */
export type Look = Paint &
  Cut & {
    name: string;
    /** Worn underneath. A bra, underwear and shapewear show only in the under layer. */
    under?: boolean;
  };

export type Hair = {
  style: "long" | "bob" | "bun" | "ponytail" | "braids" | "curly" | "short";
  color: string;
};

export type Build = "slim" | "regular" | "curvy" | "full";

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
  "bob",
  "short",
  "curly",
  "ponytail",
  "braids",
  "bun",
];
/** Natural hair colours, dark to light, for an avatar picker. */
export const HAIR_TONES = [
  "#221d1c",
  "#4a3024",
  "#a8502e",
  "#dcbd7c",
  "#ece0c4",
  "#b9b6b2",
];
export const BUILDS_OFFERED: Build[] = ["slim", "regular", "curvy", "full"];

export const SKIN_TONES = [
  "#f6e3d4",
  "#ecc9a9",
  "#d6a67c",
  "#ad7650",
  "#7c5034",
  "#4f3324",
];

const INK_PAPER = "#f7f1e6";

// ---------------------------------------------------------------------------
// Reading a piece's name
// ---------------------------------------------------------------------------

// First match wins, so the specific shades sit above the plain ones.
const COLORS: [RegExp, string][] = (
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

// What a piece usually looks like when no colour is named.
const USUAL_COLORS: [RegExp, string][] = [
  [/dark[- ]wash/, "#34496b"],
  [/light[- ]wash/, "#93aecb"],
  [/jean|denim|jorts/, "#55769e"],
  [/leather|moto|biker/, "#2b2522"],
  [/trench/, "#c9b38c"],
  [/gold|hoop|necklace|pendant|bracelet|bangle|earring|stud|jewel/, "#c9a24d"],
  [/sunglasses|shades/, "#27221f"],
  [/tights|stocking/, "#27221f"],
  [
    /\bbras?\b|bralette|underwear|undies|pant(y|ies)|briefs?|thong|shapewear|spanx/,
    "#e6c7b2",
  ],
  [/belt/, "#7a5236"],
];

const PRINTS: [RegExp, Print][] = [
  [/strip|breton|pinstripe/, "stripes"],
  [/plaid|tartan|flannel|check|gingham|houndstooth/, "plaid"],
  [/polka|dot|spot/, "dots"],
  [/floral|flower|ditsy|botanical/, "floral"],
  [/leopard|cheetah|animal|zebra|snake|tiger/, "animal"],
];

/**
 * The colour and print a name asks for, such as "navy striped". Give it the
 * name in lower case. `colorKnown` is false when no colour was named.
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
  return color
    ? { color, colorKnown: true, print }
    : { color: INK_PAPER, colorKnown: false, print };
}

function neckFor(text: string, fallback: Neck): Neck {
  if (/turtle|mock[- ]?neck|roll[- ]?neck|funnel/.test(text)) return "turtle";
  if (/v[- ]?neck|wrap|plunge/.test(text)) return "v";
  if (/strapless|tube|bandeau|corset|bustier/.test(text)) return "strapless";
  if (/cami|strappy|spaghetti|slip/.test(text)) return "straps";
  if (/square/.test(text)) return "square";
  if (/scoop|tank|bodysuit|ballet/.test(text)) return "scoop";
  const tee = /\btee\b|t-?shirt|sweatshirt/.test(text);
  if (!tee && /button|blouse|polo|oxford|flannel|\bshirt/.test(text))
    return "collar";
  if (/crew/.test(text)) return "crew";
  return fallback;
}

function sleeveFor(text: string, fallback: Sleeve): Sleeve {
  if (/rolled|pushed[- ]up/.test(text)) return "elbow";
  if (/long[- ]sleeve/.test(text)) return "long";
  if (/short[- ]sleeve/.test(text)) return "short";
  if (/3\/4|three[- ]quarter|elbow/.test(text)) return "elbow";
  if (
    /sleeveless|tank|cami|halter|strapless|tube|bandeau|corset|bustier|strappy|spaghetti|slip|vest|shell/.test(
      text,
    )
  )
    return "none";
  if (/\btee\b|t-?shirt|polo/.test(text)) return "short";
  if (
    /sweater|turtleneck|sweatshirt|hoodie|crewneck|blouse|shirt|henley|thermal|pullover|jumper|knit|flannel|tunic|bodysuit|base layer/.test(
      text,
    )
  )
    return "long";
  return fallback;
}

function fitFor(text: string, fallback: Fit): Fit {
  if (/oversized|boyfriend|slouchy|baggy|boxy/.test(text)) return "oversized";
  if (
    /fitted|bodysuit|tank|cami|rib|baby tee|tube|corset|thermal|base layer|bodycon|slim/.test(
      text,
    )
  )
    return "fitted";
  if (/hoodie|sweatshirt|crewneck|chunky|cable|fleece/.test(text))
    return "relaxed";
  return fallback;
}

function legFor(text: string): Leg {
  if (/legging|skinny|jegging|yoga|tights|slim/.test(text)) return "skinny";
  if (/wide|palazzo|culotte|baggy|barrel|balloon|cargo|snow|ski/.test(text))
    return "wide";
  if (/flare|bootcut|bell/.test(text)) return "flare";
  if (/jogger|sweatpant|track|sweats/.test(text)) return "jogger";
  return "straight";
}

function skirtLengthFor(text: string, fallback: SkirtLength): SkirtLength {
  if (/mini|micro|skort|tennis|short|little black|\blbd\b/.test(text))
    return "mini";
  if (/midi|tea[- ]length/.test(text)) return "midi";
  if (/maxi|gown|floor|long(?![- ]sleeve)/.test(text)) return "maxi";
  if (/knee/.test(text)) return "knee";
  return fallback;
}

const isKnit = (text: string) =>
  /sweater|knit|cardigan|cashmere|wool|cable|pullover|jumper|turtleneck|rib/.test(
    text,
  );

function cutFor(text: string, slot: CroquisSlot): Cut | null {
  switch (slot) {
    case "top": {
      const fit = fitFor(text, /turtleneck/.test(text) ? "fitted" : "regular");
      const length = /crop|knotted/.test(text)
        ? "crop"
        : /tunic|longline/.test(text)
          ? "long"
          : /untucked/.test(text)
            ? "hip"
            : /tuck/.test(text) || fit === "fitted"
              ? "waist"
              : "hip";
      return {
        draw: "top",
        neck: neckFor(text, "crew"),
        sleeve: sleeveFor(text, "short"),
        fit,
        length,
        knit: isKnit(text),
        hood: /hood/.test(text),
        buttons: /button|blouse|oxford|flannel|polo|henley/.test(text),
      };
    }
    case "bottom": {
      if (/skirt|skort/.test(text))
        return {
          draw: "skirt",
          shape: /pencil|bodycon|fitted|slip|satin|bias|column/.test(text)
            ? "pencil"
            : /pleat|tennis/.test(text)
              ? "pleated"
              : "aline",
          length: skirtLengthFor(text, "knee"),
        };
      if (/shorts|bermuda|jorts/.test(text))
        return {
          draw: "pants",
          leg: /bike|biker|cycling/.test(text) ? "skinny" : "straight",
          length: /bermuda|long|jorts/.test(text) ? "bermuda" : "short",
          denim: /jean|denim|jorts/.test(text),
        };
      return {
        draw: "pants",
        leg: legFor(text),
        length: /capri|culotte/.test(text)
          ? "capri"
          : /crop|ankle/.test(text)
            ? "cropped"
            : "full",
        denim: /jean|denim/.test(text),
      };
    }
    case "dress": {
      if (/jumpsuit|overall|dungaree|catsuit|onesie|romper|playsuit/.test(text))
        return {
          draw: "jumpsuit",
          neck: neckFor(text, "scoop"),
          sleeve: sleeveFor(text, "none"),
          leg: /romper|playsuit/.test(text) ? "straight" : legFor(text),
          length: /romper|playsuit|short/.test(text) ? "short" : "full",
        };
      if (/\bset\b|co-?ord|two[- ]piece|suit/.test(text))
        return {
          draw: "jumpsuit",
          neck: neckFor(text, "crew"),
          sleeve: sleeveFor(text, "long"),
          leg: legFor(text),
          length: "full",
        };
      const knit = isKnit(text);
      return {
        draw: "dress",
        neck: neckFor(text, knit ? "crew" : "scoop"),
        sleeve: sleeveFor(text, knit ? "long" : "none"),
        fit: fitFor(text, knit ? "relaxed" : "fitted"),
        shape:
          knit || /bodycon|sheath|pencil|fitted|slip|column|shift/.test(text)
            ? "pencil"
            : "aline",
        length: skirtLengthFor(text, knit ? "mini" : "knee"),
        knit,
      };
    }
    case "layer": {
      const length = (fallback: "crop" | "hip" | "thigh" | "knee" | "long") =>
        /crop|bolero|shrug/.test(text)
          ? "crop"
          : /maxi|duster|floor/.test(text)
            ? "long"
            : /long/.test(text)
              ? fallback === "knee"
                ? "long"
                : "knee"
              : fallback;
      const hood = /hood|parka|anorak|rain/.test(text);
      const closed =
        /closed|buttoned|zipped|done up|fastened/.test(text) &&
        !/un(buttoned|zipped)/.test(text);
      const draped = /draped|over (the|her|his|my|their) shoulders/.test(text);
      // A hoodie or sweatshirt is pulled on over the head, not worn open.
      if (
        /hoodie|sweatshirt|pullover|quarter[- ]zip|half[- ]zip/.test(text) &&
        !/zip[- ]up|full[- ]zip|open/.test(text)
      )
        return {
          draw: "top",
          neck: "crew",
          sleeve: "long",
          fit: fitFor(text, "relaxed"),
          length: "hip",
          knit: false,
          hood,
          buttons: false,
        };
      if (/poncho|cape|shawl|wrap|kimono|pashmina|blanket/.test(text))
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
          style: /puffer|down|quilt/.test(text) ? "puffer" : "jacket",
          sleeves: false,
          length: length("hip"),
          hood,
          belted: false,
          closed,
        };
      if (/puffer|down|quilt|parka|ski|snow|anorak/.test(text))
        return {
          draw: "outer",
          style: "puffer",
          sleeves: !draped,
          length: length(/parka/.test(text) ? "thigh" : "hip"),
          hood,
          belted: false,
          closed,
        };
      if (/blazer|sport ?coat|suit jacket/.test(text))
        return {
          draw: "outer",
          style: "blazer",
          sleeves: !draped,
          length: length("hip"),
          hood: false,
          belted: false,
          closed,
        };
      if (/trench|coat|duster|robe/.test(text))
        return {
          draw: "outer",
          style: "coat",
          sleeves: !draped,
          length: length(/pea ?coat|rain/.test(text) ? "thigh" : "knee"),
          hood,
          belted: /trench|wrap|robe|belted/.test(text),
          closed,
        };
      if (/cardigan|shrug/.test(text))
        return {
          draw: "outer",
          style: "cardigan",
          sleeves: !draped,
          length: length("hip"),
          hood: false,
          belted: false,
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
      const boot = /boot|chelsea|ugg/.test(text);
      if (boot && /knee|tall|riding|thigh|over[- ]the[- ]knee|otk/.test(text))
        return { draw: "shoes", style: "knee" };
      if (/snow|winter|ugg|shearling|moon|duck|rain|wellie/.test(text))
        return { draw: "shoes", style: "snow" };
      if (/hiking|combat|doc|lug|work boot|timberland/.test(text))
        return { draw: "shoes", style: "chunky" };
      if (boot) return { draw: "shoes", style: "ankle" };
      if (
        /sneaker|trainer|tennis|running|kicks|high[- ]top|converse/.test(text)
      )
        return { draw: "shoes", style: "sneakers" };
      if (/heel|pump|stiletto|slingback|wedge|platform/.test(text))
        return { draw: "shoes", style: "heels" };
      if (/sandal|flip[- ]?flop|slide|birkenstock|espadrille/.test(text))
        return { draw: "shoes", style: "sandals" };
      return { draw: "shoes", style: "flats" };
    }
    case "bag": {
      const style =
        /crossbody|cross[- ]body|sling|messenger|belt bag|fanny/.test(text)
          ? "crossbody"
          : /tote|shopper|beach|weekender|duffel/.test(text)
            ? "tote"
            : /clutch|wristlet|pouch|evening/.test(text)
              ? "clutch"
              : /backpack|rucksack/.test(text)
                ? "backpack"
                : "shoulder";
      return { draw: "bag", style };
    }
    case "under": {
      if (/tights|stocking|panty ?hose|hosiery|nylons/.test(text))
        return { draw: "tights" };
      if (/sock/.test(text)) return { draw: "socks" };
      if (
        /shapewear|spanx|shaper|slip shorts?|waist trainer|control/.test(text)
      )
        return {
          draw: "shapewear",
          style: /bodysuit|body ?shaper|one-piece/.test(text)
            ? "bodysuit"
            : "shorts",
        };
      if (/\bbras?\b|bralette|bandeau|nipple|pasties/.test(text))
        return {
          draw: "bra",
          straps: !/strapless|bandeau|stick|adhesive|nipple|pasties/.test(text),
        };
      if (
        /underwear|undies|pant(y|ies)|briefs?|thong|boxers?|knickers|boy ?shorts?/.test(
          text,
        )
      )
        return {
          draw: "briefs",
          rise: /high|full|boy ?short|boxer/.test(text) ? "high" : "low",
        };
      if (/cami|bodysuit|thermal|base layer/.test(text))
        return {
          draw: "top",
          neck: neckFor(text, "scoop"),
          sleeve: sleeveFor(text, "long"),
          fit: "fitted",
          length: "waist",
          knit: false,
          hood: false,
          buttons: false,
        };
      return null;
    }
    case "accessory": {
      const styles = [
        [/beanie|toque|knit hat|beret/, "beanie"],
        [/\bcap\b|baseball/, "cap"],
        [/hat|fedora|bucket/, "hat"],
        [/scarf|bandana|neckerchief/, "scarf"],
        [/sunglasses|shades|glasses/, "sunglasses"],
        [/belt/, "belt"],
        [/necklace|pendant|choker|chain|locket|pearls/, "necklace"],
        [/hoop/, "hoops"],
        [/earring|stud/, "earrings"],
        [/bracelet|bangle|watch|cuff/, "bracelet"],
        [/glove|mitten/, "gloves"],
        [/headband|scrunchie|bow|hair clip/, "headband"],
        [/\btie\b/, "tie"],
      ] as const;
      const style = styles.find(([words]) => words.test(text))?.[1];
      return style ? { draw: "accessory", style } : null;
    }
    default:
      return null;
  }
}

/** Works out how to draw a piece from its name. Null when it isn't drawn. */
export function lookFor(name: string, slot: CroquisSlot): Look | null {
  const text = name.toLowerCase();
  const cut = cutFor(text, slot);
  if (!cut) return null;
  const look = { name, ...paintFor(text), ...cut };
  return slot === "under" ? { ...look, under: true } : look;
}

const DEFAULT_HAIR: Hair = { style: "long", color: "#4a3024" };
// Words that only ever describe hair, so they count wherever they appear.
const HAIR_WORDS: [RegExp, Hair["style"]][] = [
  [/\bbun\b|top ?knot|updo|chignon/, "bun"],
  [/pony/, "ponytail"],
  [/braid|plait|pigtail/, "braids"],
  [/\bbob\b|\blob\b/, "bob"],
  [/pixie|buzz/, "short"],
  [/afro|blowout|ringlets|\bcurls\b|\bwaves\b/, "curly"],
];
// Words that could be about lashes or lips too: they need hair named nearby.
const LOOSE_HAIR_WORDS: [RegExp, Hair["style"]][] = [
  [/short|cropped/, "short"],
  [/curl|coil|wave|wavy/, "curly"],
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

type Pt = readonly [number, number];
/** A point on a limb's centre line with the limb's half-width there. */
type Rib = readonly [number, number, number];

const CX = 120;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const round = (value: number) => Math.round(value * 10) / 10;

/** Reads a [y, value] table, in a straight line between its rows. */
function at(table: readonly Pt[], y: number): number {
  const first = table[0];
  const last = table[table.length - 1];
  if (y <= first[0]) return first[1];
  for (let i = 1; i < table.length; i++) {
    const [y1, v1] = table[i];
    const [y0, v0] = table[i - 1];
    if (y <= y1) return lerp(v0, v1, (y - y0) / (y1 - y0));
  }
  return last[1];
}

/** A smooth path through the points. A point listed twice makes a corner. */
function path(points: readonly Pt[], closed = true): string {
  const n = points.length;
  const get = (i: number) =>
    closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))];
  let d = `M${round(points[0][0])} ${round(points[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    if (p1[0] === p2[0] && p1[1] === p2[1]) continue;
    d += `C${round(p1[0] + (p2[0] - p0[0]) / 6)} ${round(p1[1] + (p2[1] - p0[1]) / 6)} ${round(p2[0] - (p3[0] - p1[0]) / 6)} ${round(p2[1] - (p3[1] - p1[1]) / 6)} ${round(p2[0])} ${round(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

/** Mirrors points given as [distance from the centre line, y] into an outline. */
function sym(right: readonly Pt[]): Pt[] {
  return [
    ...right.map(([dx, y]) => [CX + dx, y] as const),
    ...[...right]
      .reverse()
      .filter(([dx]) => dx !== 0)
      .map(([dx, y]) => [CX - dx, y] as const),
  ];
}

const flip = (points: readonly Pt[]): Pt[] =>
  points.map(([x, y]) => [2 * CX - x, y] as const);
const corner = (x: number, y: number): Pt[] => [
  [x, y],
  [x, y],
];

/** The outline of a limb, with square ends. */
function tube(ribs: readonly Rib[]): Pt[] {
  const left: Pt[] = [];
  const right: Pt[] = [];
  ribs.forEach(([x, y, half], i) => {
    const before = ribs[Math.max(0, i - 1)];
    const after = ribs[Math.min(ribs.length - 1, i + 1)];
    const dx = after[0] - before[0];
    const dy = after[1] - before[1];
    const length = Math.hypot(dx, dy) || 1;
    left.push([x + (dy / length) * half, y - (dx / length) * half]);
    right.push([x - (dy / length) * half, y + (dx / length) * half]);
  });
  right.reverse();
  return [
    left[0],
    ...left,
    left[left.length - 1],
    right[0],
    ...right,
    right[right.length - 1],
  ];
}

const circle = (cx: number, cy: number, r: number) =>
  `M${round(cx - r)} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

// The figure: about ten heads tall, long in the leg, as fashion sketches are.
const BODY_HALF: Pt[] = [
  [119, 31],
  [130, 31],
  [152, 25],
  [176, 20],
  [200, 27],
  [224, 33],
  [252, 32],
];
const LEG_X: Pt[] = [
  [250, 17],
  [362, 14],
  [478, 11],
];
const LEG_HALF: Pt[] = [
  [250, 16],
  [300, 14.5],
  [340, 11],
  [362, 9],
  [395, 10.5],
  [440, 7.5],
  [478, 5],
];
const ARM: Rib[] = [
  [160, 97, 8],
  [165, 140, 7.2],
  [170, 184, 6],
  [172, 224, 5.4],
  [174, 262, 4],
];

/** A point along the right arm: 0 at the shoulder, 1 the elbow, 2 the wrist. */
function arm(t: number): Rib {
  const scaled = Math.max(0, Math.min(2, t)) * 2;
  const i = Math.min(ARM.length - 2, Math.floor(scaled));
  const a = ARM[i];
  const b = ARM[i + 1];
  const part = scaled - i;
  return [
    lerp(a[0], b[0], part),
    lerp(a[1], b[1], part),
    lerp(a[2], b[2], part),
  ];
}

const legRib = (y: number, extra = 0): Rib => [
  CX + at(LEG_X, y),
  y,
  at(LEG_HALF, y) + extra,
];
const LEG_YS = [250, 300, 340, 362, 395, 440, 478];
const FOOT: Pt[] = [
  [126, 476],
  [136, 476],
  [138.5, 498],
  [135, 517],
  [131.5, 521],
  [128.5, 516],
  [127, 498],
];
const HAND: Rib[] = [
  [174, 259, 4],
  [175.5, 273, 5],
  [175.5, 287, 3.8],
  [174.5, 297, 1.6],
];

const both = (points: readonly Pt[]) => [points, flip(points)];

function paint(
  points: readonly Pt[],
  look: Paint,
  more: Partial<Shape> = {},
): Shape {
  return {
    d: path(points),
    fill: look.color,
    print: look.print,
    sketch: !look.colorKnown,
    ...more,
  };
}
const seam = (points: readonly Pt[], more: Partial<Shape> = {}): Shape => ({
  d: path(points, false),
  line: "detail",
  ...more,
});

function body(skin: string): Shape[] {
  const flesh = { color: skin, colorKnown: true };
  return [
    ...both(tube(LEG_YS.map((y) => legRib(y)))),
    ...both(FOOT),
    ...both(tube(ARM)),
    ...both(tube(HAND)),
    sym([
      [8, 83],
      [26, 87],
      ...corner(41, 92),
      [36, 104],
      [31, 119],
      [31, 130],
      [25, 152],
      [20, 176],
      [27, 200],
      [33, 224],
      ...corner(32, 252),
      [0, 258],
    ]),
    tube([
      [CX, 58, 6.5],
      [CX, 74, 6.3],
      [CX, 87, 9],
    ]),
    sym([
      [0, 18],
      [12, 21],
      [17, 36],
      [15.5, 52],
      [9, 63],
      [0, 68],
    ]),
  ].map((points) => paint(points, flesh));
}

// ---------------------------------------------------------------------------
// Garments
// ---------------------------------------------------------------------------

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

/** Neckline to armpit, down the right side. */
function bodice(neck: Neck, sleeved: boolean, ease: number): Pt[] {
  const armpit: Pt = [31 + ease, 119 + ease * 0.3];
  const shoulder: Pt[] = sleeved
    ? [...corner(43 + ease * 0.5, 92.5), [36.5 + ease * 0.9, 106], armpit]
    : [...corner(28, 89), [25.5, 103], armpit];
  switch (neck) {
    case "strapless":
      return [[0, 124], [16, 120.5], ...corner(31 + ease, 124)];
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

function sleeve(length: Sleeve, ease: number, cuffed: boolean): Pt[] | null {
  if (length === "none") return null;
  const end = { short: 0.46, elbow: 1.15, long: 2.04 }[length];
  // Starts narrow on the shoulder slope so the sleeve head is rounded.
  const ribs: Rib[] = [
    [CX + 30, 89, 2],
    [CX + 40 + ease * 0.35, 95.5, 6.5 + ease * 0.7],
  ];
  for (let t = 0.25; t < end - 0.1; t += 0.25) {
    const [x, y, half] = arm(t);
    ribs.push([x, y, half + ease]);
  }
  const [x, y, half] = arm(end);
  ribs.push([x, y, half + (cuffed ? Math.min(ease, 2.5) : ease)]);
  return tube(ribs);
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

function topShapes(look: Paint, cut: Extract<Cut, { draw: "top" }>): Shape[] {
  const ease = EASE[cut.fit];
  const hemY =
    { crop: 158, waist: 181, hip: 216, long: 254 }[cut.length] +
    (cut.fit === "oversized" ? 8 : 0);
  const sleeved = cut.sleeve !== "none";
  const side = sideSeam(hemY, ease, DRAPE[cut.fit]);
  const hemHalf = side[side.length - 1][0];
  const shapes: Shape[] = [];

  const arm = sleeve(cut.sleeve, SLEEVE_EASE[cut.fit], cut.knit);
  if (arm) shapes.push(...both(arm).map((points) => paint(points, look)));
  if (cut.hood) shapes.push(...hoodShapes(look));
  if (cut.neck === "straps")
    shapes.push(
      ...both(
        tube([
          [CX + 17, 116, 1.3],
          [CX + 13.5, 85, 1.3],
        ]),
      ).map((points) => paint(points, look)),
    );
  shapes.push(
    paint(
      sym([...bodice(cut.neck, sleeved, ease), ...side, [0, hemY + 2]]),
      look,
    ),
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
  if (cut.neck === "collar") shapes.push(...collarFlaps(look));
  if (cut.buttons) {
    shapes.push(
      seam([
        [CX, 108],
        [CX + 0.5, hemY + 1],
      ]),
    );
    for (let y = 122; y < hemY - 6; y += 20)
      shapes.push({
        d: circle(CX + 3.5, y, 1.1),
        fill: "#fbf9f3",
        line: "detail",
      });
  }
  if (cut.knit) {
    shapes.push(
      seam([
        [CX - hemHalf + 1, hemY - 6.5],
        [CX, hemY - 5],
        [CX + hemHalf - 1, hemY - 6.5],
      ]),
      ...ribbing(CX - hemHalf, CX + hemHalf, hemY),
    );
    if (cut.sleeve === "long")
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
      [362, 2],
      [488, 1.5],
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
      [362, 1],
      [488, 0.8],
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
      [362, 3.5],
      [420, 3],
      [488, 0.8],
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
      [362, 1.5],
      [466, 2],
      [488, 5],
    ],
  },
};

const WAIST_Y = 171;
const WAIST_HALF = at(BODY_HALF, WAIST_Y) + 2;

function pantsShapes(
  look: Paint,
  cut: {
    leg: Leg;
    length: "short" | "bermuda" | "capri" | "cropped" | "full";
    denim: boolean;
  },
): Shape[] {
  const { outer, inner } = LEG_EDGES[cut.leg];
  const hemY = {
    short: 298,
    bermuda: 352,
    capri: 420,
    cropped: 462,
    full: 488,
  }[cut.length];
  const flare = cut.length === "short" && cut.leg !== "skinny" ? 2.5 : 0;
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
  else if (cut.leg !== "skinny" && cut.length !== "short")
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
  return shapes;
}

const HEM_Y: Record<SkirtLength, number> = {
  mini: 296,
  knee: 366,
  midi: 426,
  maxi: 494,
};

function skirtHalf(shape: "pencil" | "aline" | "pleated", hemY: number) {
  return shape === "pencil"
    ? Math.max(28.5, 35 - (hemY - 224) * 0.045)
    : 36 + (hemY - 224) * (shape === "pleated" ? 0.19 : 0.16);
}

function skirtShapes(
  look: Paint,
  cut: Extract<Cut, { draw: "skirt" }>,
): Shape[] {
  const hemY = HEM_Y[cut.length];
  const hemHalf = skirtHalf(cut.shape, hemY);
  const shapes = [
    paint(
      sym([
        ...corner(WAIST_HALF, WAIST_Y),
        [cut.shape === "pencil" ? 34.5 : 36, 224],
        ...corner(hemHalf, hemY),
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
  return shapes;
}

function dressShapes(
  look: Paint,
  cut: Extract<Cut, { draw: "dress" }>,
): Shape[] {
  const ease = EASE[cut.fit];
  const hemY = HEM_Y[cut.length];
  const hemHalf = skirtHalf(cut.shape, hemY) + ease * 0.6;
  const sleeved = cut.sleeve !== "none";
  const shapes: Shape[] = [];
  const arm = sleeve(cut.sleeve, SLEEVE_EASE[cut.fit], cut.knit);
  if (arm) shapes.push(...both(arm).map((points) => paint(points, look)));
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
  shapes.push(
    paint(
      sym([
        ...bodice(cut.neck, sleeved, ease),
        ...waist,
        [waistHalf, 176],
        [34 + ease + (cut.shape === "aline" ? 2 : 0), 224],
        ...corner(hemHalf, hemY),
        [hemHalf * 0.5, hemY + 3],
        [0, hemY + 2],
      ]),
      look,
    ),
  );
  if (cut.neck === "turtle")
    shapes.push(
      paint(
        sym([[0, 70.5], ...corner(8.5, 69), ...corner(11, 88), [0, 92]]),
        look,
      ),
    );
  if (cut.neck === "collar") shapes.push(...collarFlaps(look));
  if (cut.shape === "aline" && cut.fit === "fitted")
    shapes.push(
      seam([
        [CX - waistHalf, 176],
        [CX, 178.5],
        [CX + waistHalf, 176],
      ]),
    );
  if (cut.knit) shapes.push(...ribbing(CX - hemHalf, CX + hemHalf, hemY + 1));
  return shapes;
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

  const ease = {
    jacket: 6,
    blazer: 4.5,
    coat: 6.5,
    puffer: 10.5,
    cardigan: 5.5,
  }[cut.style];
  const hemY = { crop: 170, hip: 228, thigh: 294, knee: 364, long: 442 }[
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
  const shoulder: Pt[] = cut.sleeves
    ? [...corner(44 + ease * 0.5, 92), [37 + ease * 0.9, 106]]
    : [...corner(38, 90.5), [33 + ease * 0.5, 106]];
  const panel: Pt[] = [
    ...corner(11.5, 83.5),
    ...shoulder,
    [31 + ease, 119 + ease * 0.3],
    ...side,
    ...corner(gap, hemY + 1),
    [gap, Math.min(breakY + 24, hemY - 4)],
    ...corner(gap + 1.5, Math.min(breakY, hemY - 12)),
  ].map(([dx, y]) => [CX + dx, y] as const);

  const shapes: Shape[] = [];
  const sleeveEase = ease * 0.72 + 1;
  if (cut.sleeves) {
    const arm = sleeve("long", sleeveEase, cut.style !== "coat");
    if (arm) shapes.push(...both(arm).map((points) => paint(points, look)));
  }
  if (cut.hood) shapes.push(...hoodShapes(look));
  shapes.push(...both(panel).map((points) => paint(points, look)));

  if (lapels)
    shapes.push(
      ...both([
        ...corner(CX + 11.5, 83.5),
        ...corner(CX + 25, 104),
        ...corner(CX + 19.5, 109),
        ...corner(CX + gap + 1.5, breakY),
      ]).map((points) => paint(points, look)),
    );
  if (cut.style === "jacket" && !cut.hood) shapes.push(...collarFlaps(look));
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
  if (cut.style === "cardigan") {
    shapes.push(
      ...ribbing(CX + gap, CX + hemHalf, hemY).flatMap((tick) => [tick]),
    );
    for (let y = breakY + 12; y < hemY - 8; y += 20)
      shapes.push({
        d: circle(CX + gap + 3, y, 1.1),
        fill: "#fbf9f3",
        line: "detail",
      });
  }
  if (cut.closed && lapels)
    for (let y = breakY + 12; y < Math.min(hemY - 8, 240); y += 24)
      shapes.push({ d: circle(CX, y, 1.6), fill: INK_PAPER, line: "detail" });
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
  const ys = [topY, ...[400, 440].filter((y) => y > topY + 14), 468];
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

function shoeShapes(
  look: Paint,
  cut: Extract<Cut, { draw: "shoes" }>,
): Shape[] {
  const sole = { color: "#f7f3ea", colorKnown: true };
  const dark = { color: "#3a322d", colorKnown: true };
  switch (cut.style) {
    case "knee":
      return both(boot(378, 2.5)).map((points) => paint(points, look));
    case "ankle":
      return both(boot(454, 2.5)).map((points) => paint(points, look));
    case "snow":
    case "chunky": {
      const topY = cut.style === "snow" ? 426 : 444;
      const shaft: Pt[] = [
        ...corner(120.5, topY),
        ...corner(141.5, topY),
        [142.5, 490],
        [143.5, 510],
        ...corner(142, 516),
        ...corner(120, 516),
        [118.5, 510],
        [119.5, 490],
      ];
      const tread: Pt[] = [
        ...corner(119, 515),
        ...corner(143, 515),
        ...corner(143.5, 522),
        ...corner(118.5, 522),
      ];
      const cuff: Pt[] = [
        ...corner(119, topY - 3),
        ...corner(143, topY - 3),
        ...corner(143, topY + 8),
        ...corner(119, topY + 8),
      ];
      return [
        ...both(shaft).map((points) => paint(points, look)),
        ...both(tread).map((points) => paint(points, dark)),
        ...(cut.style === "snow"
          ? both(cuff).map((points) => paint(points, sole))
          : [470, 482, 494].flatMap((y) =>
              both([
                [127, y],
                [135, y - 1],
              ]).map((points) => seam(points)),
            )),
      ];
    }
    case "sneakers": {
      const upper: Pt[] = [
        ...corner(124.5, 484),
        ...corner(137.5, 484),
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
      return [
        ...both(upper).map((points) => paint(points, look)),
        ...both(tread).map((points) => paint(points, sole)),
        ...[491, 497, 503].flatMap((y) =>
          both([
            [127.5, y],
            [134.5, y],
          ]).map((points) => seam(points)),
        ),
      ];
    }
    case "heels":
      return both([
        ...corner(126.8, 498),
        ...corner(136.6, 498),
        [137.8, 508],
        [135.2, 518],
        [132, 524],
        [128.8, 518],
        [126.6, 508],
      ]).map((points) => paint(points, look));
    case "sandals":
      return [
        ...both([
          [127, 516],
          [136.5, 516],
          [134, 523],
          [130, 523],
        ]).map((points) => paint(points, look)),
        ...[490, 506].flatMap((y) =>
          both([
            [126.4, y],
            [137.6, y + 1],
          ]).map((points) =>
            seam(points, {
              stroke: look.color,
              strokeWidth: 2.4,
              line: "none",
            }),
          ),
        ),
      ];
    default:
      return [
        ...both([
          ...corner(126.4, 502),
          ...corner(137.2, 502),
          [138.2, 511],
          [135.6, 518.5],
          [132, 522],
          [128.6, 518.5],
          [126.4, 511],
        ]).map((points) => paint(points, look)),
        ...both([
          [127.5, 507],
          [136.5, 507],
        ]).map((points) => seam(points)),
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
      const top = big ? 204 : 198;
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

function accessoryShapes(
  look: Paint,
  cut: Extract<Cut, { draw: "accessory" }>,
): Shape[] {
  const line = (points: Pt[], width: number): Shape =>
    seam(points, { stroke: look.color, strokeWidth: width, line: "none" });
  switch (cut.style) {
    case "beanie":
      return [
        paint(
          sym([[0, 8], [12.5, 11], [19.5, 24], ...corner(21, 40), [0, 36]]),
          look,
        ),
        seam([
          [CX - 20.5, 31],
          [CX, 27.5],
          [CX + 20.5, 31],
        ]),
        ...ribbing(CX - 20, CX + 20, 38),
      ];
    case "hat":
      return [
        paint(
          sym([
            [0, 24.5],
            [22, 25.5],
            [37, 30],
            [22, 35.5],
            [0, 37],
          ]),
          look,
        ),
        paint(
          sym([
            [0, 6],
            [12.5, 7.5],
            [17.5, 17],
            ...corner(18.5, 30),
            [0, 32.5],
          ]),
          look,
        ),
        seam([
          [CX - 18, 25],
          [CX, 27.5],
          [CX + 18, 25],
        ]),
      ];
    case "cap":
      return [
        paint(
          sym([[0, 10], [13, 12.5], [19, 25], ...corner(19.5, 34), [0, 32]]),
          look,
        ),
        paint(
          [
            [CX - 19, 33],
            [CX, 30.5],
            [CX + 19, 33],
            [CX + 25, 39.5],
            [CX, 42.5],
            [CX - 25, 39.5],
          ],
          look,
        ),
      ];
    case "scarf":
      return [
        paint(
          [
            ...corner(CX + 2, 90),
            ...corner(CX + 15, 89),
            ...corner(CX + 18, 152),
            ...corner(CX + 6, 154),
          ],
          look,
        ),
        paint(
          sym([
            [0, 69.5],
            [11, 70.5],
            [17, 80],
            [14.5, 93],
            [0, 97],
          ]),
          look,
        ),
        seam([
          [CX - 13, 80],
          [CX + 1, 86],
          [CX + 14, 79],
        ]),
        ...[8, 11.5, 15].map((dx) =>
          seam([
            [CX + dx, 153],
            [CX + dx + 0.5, 160],
          ]),
        ),
      ];
    case "sunglasses":
      return [
        ...both([
          [CX + 3.2, 38.5],
          [CX + 14, 38],
          [CX + 15.2, 41.5],
          [CX + 13, 46.5],
          [CX + 5.2, 46.5],
          [CX + 3, 42.5],
        ]).map((points) => paint(points, look, { opacity: 0.92 })),
        seam([
          [CX - 3.2, 39.5],
          [CX, 38.6],
          [CX + 3.2, 39.5],
        ]),
      ];
    case "belt":
      return [
        paint(
          sym([
            ...corner(0, 172.5),
            ...corner(23.5, 171.5),
            ...corner(24, 179),
            ...corner(0, 180),
          ]),
          look,
        ),
        {
          d: path([
            ...corner(CX - 4, 171.5),
            ...corner(CX + 4, 171.5),
            ...corner(CX + 4, 180.5),
            ...corner(CX - 4, 180.5),
          ]),
          fill: "#c9a24d",
          line: "detail",
        },
      ];
    case "necklace":
      return [
        line(
          [
            [CX - 9.5, 85],
            [CX - 5.5, 99],
            [CX, 104],
            [CX + 5.5, 99],
            [CX + 9.5, 85],
          ],
          1.1,
        ),
        { d: circle(CX, 106, 1.9), fill: look.color, line: "detail" },
      ];
    case "hoops":
      return [-18.5, 18.5].map((dx) => ({
        d: circle(CX + dx, 56.5, 4.2),
        stroke: look.color,
        strokeWidth: 1.3,
        line: "none" as const,
      }));
    case "earrings":
      return [-17.2, 17.2].map((dx) => ({
        d: circle(CX + dx, 52.5, 2),
        fill: look.color,
        line: "detail" as const,
      }));
    case "bracelet":
      return [
        paint(
          [
            ...corner(168.5, 252),
            ...corner(179.5, 252.6),
            ...corner(179.6, 257.6),
            ...corner(168.6, 257),
          ],
          look,
        ),
      ];
    case "gloves":
      return both(
        tube([
          [174, 250, 5.6],
          [175.5, 272, 6.2],
          [175.5, 288, 5],
          [174.5, 299, 2.4],
        ]),
      ).map((points) => paint(points, look));
    case "headband":
      return [
        line(
          [
            [CX - 17, 33],
            [CX - 11, 21.5],
            [CX, 18],
            [CX + 11, 21.5],
            [CX + 17, 33],
          ],
          3.2,
        ),
      ];
    default:
      return [
        paint(
          [
            ...corner(CX - 2.6, 92),
            ...corner(CX + 2.6, 92),
            [CX + 4.2, 138],
            ...corner(CX, 147),
            [CX - 4.2, 138],
          ],
          look,
        ),
      ];
  }
}

function hairShapes(hair: Hair): { back: Shape[]; front: Shape[] } {
  const tint = { color: hair.color, colorKnown: true };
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

function face(lips?: string): Shape[] {
  return [
    ...both([
      [CX + 4.5, 42.5],
      [CX + 8.5, 41],
      [CX + 12, 42.8],
    ]).map((points) => seam(points)),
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
        buttons: false,
      }),
    ];
  return [
    ...pantsShapes(look, { leg: "skinny", length: "short", denim: false }),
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

const TALL_BOOTS = new Set(["knee", "snow", "chunky", "ankle"]);
/** Drawn only while she is dressing the layer underneath. */
const UNDER_ONLY = new Set<Cut["draw"]>(["bra", "briefs", "shapewear"]);

// How much wider than the drawn figure each build is, as [height, times].
const BUILDS: Record<Exclude<Build, "regular">, Pt[]> = {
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

/** Moves a path's points out from the centre line, by how high they are. */
function widen(d: string, times: readonly Pt[]): string {
  const out = (x: number, y: number) => CX + (x - CX) * at(times, y);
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
  const hairParts = hairShapes(hair ?? DEFAULT_HAIR);
  // Looser tops go over closer-fitting ones.
  const tops = of("top").sort((a, b) => EASE[a.fit] - EASE[b.fit]);
  const bottoms = of("pants");
  const shoes = of("shoes");
  // Boots go over slim trousers and under loose ones.
  const looseHem = bottoms.some(
    (look) =>
      look.leg !== "skinny" &&
      (look.length === "full" || look.length === "cropped"),
  );
  const over = (look: (typeof shoes)[number]) =>
    look.style === "knee" || (TALL_BOOTS.has(look.style) && !looseHem);
  const worn = (style: string) =>
    of("accessory").filter((look) => look.style === style);
  const head = ["beanie", "hat", "cap", "headband"];
  const neck = ["scarf", "necklace", "tie"];

  const shapes = [
    ...hairParts.back,
    ...body(skin),
    ...face(lips),
    ...of("tights").flatMap((look) =>
      mark(
        look,
        [...both(tube(LEG_YS.map((y) => legRib(y, 0.4)))), ...both(FOOT)].map(
          (points) => paint(points, look, { opacity: 0.72 }),
        ),
      ),
    ),
    ...of("socks").flatMap((look) =>
      mark(
        look,
        [
          ...both(tube([legRib(436, 1.6), legRib(456, 1.8), legRib(478, 2)])),
          ...both(FOOT),
        ].map((points) => paint(points, look)),
      ),
    ),
    ...of("briefs").flatMap((look) => mark(look, briefsShapes(look, look))),
    ...of("bra").flatMap((look) => mark(look, braShapes(look, look))),
    ...of("shapewear").flatMap((look) =>
      mark(look, shapewearShapes(look, look)),
    ),
    ...shoes
      .filter((look) => !over(look))
      .flatMap((look) => mark(look, shoeShapes(look, look))),
    ...tops
      .filter((look) => look.length === "waist")
      .flatMap((look) => mark(look, topShapes(look, look))),
    ...bottoms.flatMap((look) => mark(look, pantsShapes(look, look))),
    ...of("skirt").flatMap((look) => mark(look, skirtShapes(look, look))),
    ...of("jumpsuit").flatMap((look) =>
      mark(look, [
        ...pantsShapes(look, {
          leg: look.leg,
          length: look.length,
          denim: false,
        }),
        ...topShapes(look, {
          draw: "top",
          neck: look.neck,
          sleeve: look.sleeve,
          fit: "fitted",
          length: "waist",
          knit: false,
          hood: false,
          buttons: false,
        }),
      ]),
    ),
    ...tops
      .filter((look) => look.length !== "waist")
      .flatMap((look) => mark(look, topShapes(look, look))),
    ...of("dress").flatMap((look) => mark(look, dressShapes(look, look))),
    ...worn("belt").flatMap((look) => mark(look, accessoryShapes(look, look))),
    ...shoes.filter(over).flatMap((look) => mark(look, shoeShapes(look, look))),
    ...of("outer").flatMap((look) => mark(look, outerShapes(look, look))),
    ...of("accessory")
      .filter((look) => neck.includes(look.style))
      .flatMap((look) => mark(look, accessoryShapes(look, look))),
    ...of("bag").flatMap((look) => mark(look, bagShapes(look, look))),
    ...["bracelet", "gloves"].flatMap((style) =>
      worn(style).flatMap((look) => mark(look, accessoryShapes(look, look))),
    ),
    ...hairParts.front,
    ...["earrings", "hoops", "sunglasses"].flatMap((style) =>
      worn(style).flatMap((look) => mark(look, accessoryShapes(look, look))),
    ),
    ...of("accessory")
      .filter((look) => head.includes(look.style))
      .flatMap((look) => mark(look, accessoryShapes(look, look))),
  ];
  if (build === "regular") return shapes;
  return shapes.map((shape) => ({
    ...shape,
    d: widen(shape.d, BUILDS[build]),
  }));
}
