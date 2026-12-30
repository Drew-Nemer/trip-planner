/**
 * The details of a piece that a person can change by tapping: neckline, fit,
 * length, pattern, material, colour and so on.
 *
 * Nobody has to fill any of this in. A piece's name is read first ("black
 * cable knit turtleneck"), and that reading is the starting point. A change
 * is kept as the difference from the reading, so renaming a piece still
 * works and only what the person chose stays fixed.
 */

import {
  type BagStyle,
  type Closure,
  type CroquisSlot,
  type Cut,
  type Finish,
  type Fit,
  type HoseHeight,
  type Leg,
  type Look,
  lookFor,
  type Material,
  type Neck,
  type PantLength,
  type Print,
  type ShoeStyle,
  type SkirtLength,
  type SkirtShape,
  type Sleeve,
} from "./croquis";
import { alikeOf, EXTRAS } from "./extras";

export type Choice = { value: string; label: string };

export type Detail = {
  key: string;
  /** What the detail is called on screen: "Neckline". */
  label: string;
  /** The choice in force now. Empty for a colour nobody has named. */
  value: string;
  choices: Choice[];
  /**
   * How a choice is best pictured: the whole piece, its neckline close up,
   * a swatch of cloth, or a dot of colour.
   */
  show: "piece" | "neck" | "swatch" | "color";
};

/**
 * What a person changed, by detail: `{ neck: "v", color: "#232f4c" }`. When
 * they gave it a name that doesn't say what it is, such as "The fluffy one",
 * `is` says it instead: `{ is: "White faux fur coat" }`.
 */
export type Changes = Record<string, string>;

const list = <T extends string>(...pairs: [T, string][]): Choice[] =>
  pairs.map(([value, label]) => ({ value, label }));

const NECKS = list<Neck>(
  ["crew", "Crew"],
  ["scoop", "Scoop"],
  ["v", "V-neck"],
  ["square", "Square"],
  ["boat", "Boat"],
  ["turtle", "Turtleneck"],
  ["cowl", "Cowl"],
  ["collar", "Collar"],
  ["sweetheart", "Sweetheart"],
  ["straps", "Thin straps"],
  ["halter", "Halter"],
  ["offshoulder", "Off the shoulder"],
  ["oneshoulder", "One shoulder"],
  ["strapless", "Strapless"],
);
const SLEEVES = list<Sleeve>(
  ["none", "Sleeveless"],
  ["short", "Short"],
  ["elbow", "To the elbow"],
  ["long", "Long"],
);
const FITS = list<Fit>(
  ["fitted", "Fitted"],
  ["regular", "Regular"],
  ["relaxed", "Relaxed"],
  ["oversized", "Oversized"],
);
const TOP_LENGTHS = list(
  ["crop", "Cropped"],
  ["waist", "Tucked in"],
  ["hip", "To the hip"],
  ["long", "Long"],
);
const LEGS = list<Leg>(
  ["skinny", "Skinny"],
  ["straight", "Straight"],
  ["wide", "Wide"],
  ["flare", "Flared"],
  ["jogger", "Jogger"],
);
const PANT_LENGTHS = list<PantLength>(
  ["micro", "Micro"],
  ["short", "Shorts"],
  ["mid", "Mid-thigh"],
  ["bermuda", "Bermuda"],
  ["capri", "Capri"],
  ["cropped", "Ankle"],
  ["full", "Full length"],
);
const FINISHES = list<Finish>(
  ["none", "Plain"],
  ["tailored", "Pleats"],
  ["cargo", "Cargo pockets"],
  ["sport", "Side stripe"],
  ["raw", "Raw hem"],
);
const TOP_CLOSURES = list<Closure>(
  ["none", "None"],
  ["buttons", "Buttons"],
  ["placket", "A few buttons"],
  ["halfzip", "Half zip"],
  ["zip", "Zip"],
);
const HOSE = list<HoseHeight>(
  ["waist", "To the waist"],
  ["thigh", "Thigh-high"],
  ["knee", "Knee-high"],
);
const SOCKS = list<HoseHeight>(
  ["ankle", "Ankle"],
  ["crew", "Crew"],
  ["knee", "Knee-high"],
  ["thigh", "Over the knee"],
);
const SKIRT_SHAPES = list<SkirtShape>(
  ["aline", "A-line"],
  ["pleated", "Pleated"],
  ["wrap", "Wrap"],
  ["pencil", "Pencil"],
  ["bodycon", "Bodycon"],
  ["bandage", "Bandage"],
);
const DRESS_SHAPES = list<SkirtShape>(
  ["aline", "A-line"],
  ["wrap", "Wrap"],
  ["pencil", "Sheath"],
  ["bodycon", "Bodycon"],
  ["bandage", "Bandage"],
);
const SKIRT_LENGTHS = list<SkirtLength>(
  ["micro", "Micro"],
  ["mini", "Mini"],
  ["knee", "Knee"],
  ["midi", "Midi"],
  ["maxi", "Maxi"],
);
const OUTER_STYLES = list(
  ["jacket", "Jacket"],
  ["blazer", "Blazer"],
  ["coat", "Coat"],
  ["puffer", "Puffer"],
  ["cardigan", "Cardigan"],
  ["waistcoat", "Waistcoat"],
  ["cape", "Cape or poncho"],
);
const OUTER_LENGTHS = list(
  ["crop", "Cropped"],
  ["hip", "Hip"],
  ["thigh", "Thigh"],
  ["knee", "Knee"],
  ["long", "Long"],
);
const CLOSURES = list<Closure>(
  ["none", "None"],
  ["buttons", "Buttons"],
  ["double", "Double-breasted"],
  ["zip", "Zip"],
);
const SHOES = list<ShoeStyle>(
  ["sneakers", "Sneakers"],
  ["hightops", "High-tops"],
  ["flats", "Flats"],
  ["loafers", "Loafers"],
  ["maryjanes", "Mary Janes"],
  ["mules", "Mules or clogs"],
  ["slippers", "Slippers"],
  ["sandals", "Sandals"],
  ["flipflops", "Flip-flops"],
  ["oxfords", "Oxfords"],
  ["strappy", "Strappy heels"],
  ["heels", "Heels"],
  ["kitten", "Kitten heels"],
  ["block", "Block heels"],
  ["slingbacks", "Slingbacks"],
  ["platforms", "Platforms"],
  ["wedges", "Wedges"],
  ["ankle", "Ankle boots"],
  ["chelsea", "Chelsea boots"],
  ["chunky", "Combat or hiking"],
  ["cowboy", "Cowboy boots"],
  ["snow", "Snow boots"],
  ["ski", "Ski boots"],
  ["skates", "Skates"],
  ["rain", "Rain boots"],
  ["knee", "Knee-high boots"],
  ["otk", "Over the knee"],
);
const BAGS = list<BagStyle>(
  ["crossbody", "Crossbody"],
  ["shoulder", "Shoulder"],
  ["mini", "Mini"],
  ["bucket", "Bucket"],
  ["tote", "Tote"],
  ["tophandle", "Top handle"],
  ["clutch", "Clutch"],
  ["beltbag", "Belt bag"],
  ["backpack", "Backpack"],
  ["duffel", "Weekender"],
);
const PRINTS = list<Print | "none">(
  ["none", "Plain"],
  ["stripes", "Stripes"],
  ["pinstripe", "Pinstripe"],
  ["plaid", "Plaid"],
  ["gingham", "Gingham"],
  ["houndstooth", "Houndstooth"],
  ["argyle", "Argyle"],
  ["fairisle", "Fair Isle"],
  ["dots", "Dots"],
  ["floral", "Floral"],
  ["animal", "Leopard"],
  ["zebra", "Zebra"],
  ["tiger", "Tiger"],
  ["snake", "Snake"],
  ["cow", "Cow"],
  ["camo", "Camo"],
);
const MATERIALS = list<Material | "none">(
  ["none", "Smooth"],
  ["knit", "Knit"],
  ["cable", "Cable knit"],
  ["ribbed", "Ribbed"],
  ["wool", "Wool"],
  ["fuzzy", "Fleece"],
  ["fur", "Fur"],
  ["denim", "Denim"],
  ["leather", "Leather"],
  ["satin", "Satin or silk"],
  ["velvet", "Velvet"],
  ["lace", "Lace"],
  ["sequin", "Sequins"],
  ["quilted", "Quilted"],
  ["corduroy", "Corduroy"],
  ["tweed", "Tweed"],
  ["sheer", "Sheer"],
  ["net", "Fishnet"],
);

const flag = (off: string, on: string) => list(["no", off], ["yes", on]);

/** The named colours offered first. Any other colour can be picked too. */
export const PALETTE: { name: string; hex: string }[] = [
  { name: "White", hex: "#fbf9f3" },
  { name: "Cream", hex: "#efe5d0" },
  { name: "Beige", hex: "#d3c2a4" },
  { name: "Camel", hex: "#b98a55" },
  { name: "Brown", hex: "#7a5236" },
  { name: "Chocolate", hex: "#4a3024" },
  { name: "Black", hex: "#27221f" },
  { name: "Charcoal", hex: "#4a4847" },
  { name: "Grey", hex: "#9d9a97" },
  { name: "Silver", hex: "#c5c7ca" },
  { name: "Navy", hex: "#232f4c" },
  { name: "Denim", hex: "#55769e" },
  { name: "Blue", hex: "#4a78b5" },
  { name: "Light blue", hex: "#a8c6e2" },
  { name: "Teal", hex: "#2e8e8c" },
  { name: "Forest", hex: "#1f5a41" },
  { name: "Green", hex: "#4d8a57" },
  { name: "Sage", hex: "#a9c3a5" },
  { name: "Olive", hex: "#6d6f3f" },
  { name: "Yellow", hex: "#efd66a" },
  { name: "Mustard", hex: "#c99a2b" },
  { name: "Orange", hex: "#e0822f" },
  { name: "Rust", hex: "#b0532c" },
  { name: "Coral", hex: "#f0977e" },
  { name: "Red", hex: "#bf2b2b" },
  { name: "Burgundy", hex: "#6c1f2d" },
  { name: "Hot pink", hex: "#d83a8e" },
  { name: "Pink", hex: "#e58fa9" },
  { name: "Blush", hex: "#e4b6b5" },
  { name: "Lavender", hex: "#b9a6d9" },
  { name: "Purple", hex: "#5e3a78" },
];

const HEX = /^#[0-9a-f]{6}$/i;
const yes = (on: boolean | undefined) => (on ? "yes" : "no");

/** The details a person can change on this piece, in the order to show them. */
export function detailsFor(look: Look): Detail[] {
  const d = (
    key: string,
    label: string,
    value: string,
    choices: Choice[],
    show: Detail["show"] = "piece",
  ): Detail => ({ key, label, value, choices, show });
  const surface: Detail[] = [
    d("print", "Pattern", look.print ?? "none", PRINTS, "swatch"),
    d("material", "Material", look.material ?? "none", MATERIALS, "swatch"),
    d(
      "color",
      "Color",
      look.colorKnown ? look.color.toLowerCase() : "",
      PALETTE.map(({ name, hex }) => ({ value: hex, label: name })),
      "color",
    ),
  ];
  switch (look.draw) {
    case "top":
      return [
        d("neck", "Neckline", look.neck, NECKS, "neck"),
        d("sleeve", "Sleeves", look.sleeve, SLEEVES),
        d("fit", "Fit", look.fit, FITS),
        d("length", "Length", look.length, TOP_LENGTHS),
        d("boned", "Structure", yes(look.boned), flag("Soft", "Corset")),
        d("closure", "Fastening", look.closure, TOP_CLOSURES),
        d("hood", "Hood", yes(look.hood), flag("No hood", "Hood")),
        d("bow", "Bow", yes(look.bow), flag("No bow", "Bow")),
        ...(look.neck === "collar"
          ? [
              d(
                "contrast",
                "Collar",
                yes(look.contrast),
                flag("The same", "White"),
              ),
            ]
          : []),
        ...surface,
      ];
    case "pants":
      return [
        d("kind", "Kind", "pants", BOTTOM_KINDS),
        d("leg", "Leg", look.leg, LEGS),
        d("length", "Length", look.length, PANT_LENGTHS),
        d("finish", "Details", look.finish, FINISHES),
        ...surface,
      ];
    case "skirt":
      return [
        d("kind", "Kind", "skirt", BOTTOM_KINDS),
        d("shape", "Shape", look.shape, SKIRT_SHAPES),
        d("length", "Length", look.length, SKIRT_LENGTHS),
        ...surface,
      ];
    case "dress":
      return [
        d("kind", "Kind", "dress", DRESS_KINDS),
        d("shape", "Shape", look.shape, DRESS_SHAPES),
        d("length", "Length", look.length, SKIRT_LENGTHS),
        d("neck", "Neckline", look.neck, NECKS, "neck"),
        d("sleeve", "Sleeves", look.sleeve, SLEEVES),
        d("fit", "Fit", look.fit, FITS),
        d("boned", "Structure", yes(look.boned), flag("Soft", "Corset")),
        d("bow", "Bow", yes(look.bow), flag("No bow", "Bow")),
        ...surface,
      ];
    case "jumpsuit":
      return [
        d("kind", "Kind", "jumpsuit", DRESS_KINDS),
        d("neck", "Neckline", look.neck, NECKS, "neck"),
        d("sleeve", "Sleeves", look.sleeve, SLEEVES),
        d("leg", "Leg", look.leg, LEGS),
        d(
          "length",
          "Length",
          look.length,
          list(["short", "Romper"], ["full", "Full length"]),
        ),
        ...surface,
      ];
    case "set":
      return [
        d("kind", "Kind", "set", DRESS_KINDS),
        d("neck", "Neckline", look.neck, NECKS, "neck"),
        d("sleeve", "Sleeves", look.sleeve, SLEEVES),
        d("fit", "Fit", look.fit, FITS),
        d("buttons", "Buttons", yes(look.buttons), flag("None", "Buttons")),
        d("bottom", "Below", look.bottom, SET_BOTTOMS),
        ...(look.bottom === "trousers"
          ? [d("leg", "Leg", look.leg, LEGS)]
          : []),
        ...surface,
      ];
    case "swim": {
      const kind = SWIM_KINDS[look.style];
      return [
        ...(kind ? [d("kind", "Kind", kind, DRESS_KINDS)] : []),
        ...(look.style === "bottoms"
          ? []
          : [d("neck", "Neckline", look.neck, SWIM_NECKS)]),
        ...(look.style === "bikini" || look.style === "bottoms"
          ? [d("rise", "Waist", look.rise, RISES)]
          : []),
        ...surface,
      ];
    }
    case "outer":
      // A waistcoat is always a waistcoat's length, and worn done up.
      if (look.style === "waistcoat")
        return [
          d("style", "Kind", look.style, OUTER_STYLES),
          d("closure", "Fastening", closureOf(look), WAISTCOAT_CLOSURES),
          ...surface,
        ];
      return [
        d("style", "Kind", look.style, OUTER_STYLES),
        d("length", "Length", look.length, OUTER_LENGTHS),
        d("sleeves", "Sleeves", yes(look.sleeves), flag("Vest", "Sleeves")),
        d("closure", "Fastening", closureOf(look), CLOSURES),
        d("closed", "Worn", yes(look.closed), flag("Open", "Done up")),
        d("hood", "Hood", yes(look.hood), flag("No hood", "Hood")),
        d("belted", "Belt", yes(look.belted), flag("No belt", "Belted")),
        d("trim", "Fur trim", yes(look.trim), flag("None", "Fur trim")),
        ...surface,
      ];
    case "shoes":
      return [d("style", "Kind", look.style, SHOES), ...surface];
    case "bag":
      return [d("style", "Kind", look.style, BAGS), ...surface];
    case "tights":
      return [d("height", "Length", look.height, HOSE), ...surface];
    case "socks":
      return [d("height", "Length", look.height, SOCKS), ...surface];
    case "accessory": {
      const alike = alikeOf(look.style);
      return [
        ...(alike.length > 1
          ? [
              d(
                "style",
                "Kind",
                look.style,
                alike.map((style) => ({
                  value: style,
                  label: EXTRAS[style].label,
                })),
              ),
            ]
          : []),
        ...(EXTRAS[look.style].place === "eyes" && !/goggles/.test(look.style)
          ? [d("clear", "Glass", yes(look.clear), flag("Dark", "Clear"))]
          : []),
        ...surface,
      ];
    }
    default:
      return surface;
  }
}

const BOTTOM_KINDS = list(["pants", "Trousers"], ["skirt", "Skirt"]);
const DRESS_KINDS = list(
  ["dress", "Dress"],
  ["jumpsuit", "Jumpsuit"],
  ["set", "Two-piece set"],
  ["swimsuit", "Swimsuit"],
  ["bikini", "Bikini"],
);
const SET_BOTTOMS = list(
  ["trousers", "Trousers"],
  ["shorts", "Shorts"],
  ["skirt", "Skirt"],
);
/** Half a bikini stays that half: it has no other kind to switch to. */
const SWIM_KINDS: Partial<
  Record<Extract<Look, { draw: "swim" }>["style"], string>
> = { onepiece: "swimsuit", bikini: "bikini" };
const SWIM_NECKS = list<Neck>(
  ["scoop", "Scoop"],
  ["v", "V-neck"],
  ["square", "Square"],
  ["straps", "Thin straps"],
  ["halter", "Halter"],
  ["oneshoulder", "One shoulder"],
  ["sweetheart", "Sweetheart"],
  ["strapless", "Strapless"],
);
const WAISTCOAT_CLOSURES = list<Closure>(
  ["buttons", "Buttons"],
  ["double", "Double-breasted"],
);
const RISES = list(["low", "Low"], ["high", "High"]);

function closureOf(look: Extract<Look, { draw: "outer" }>): Closure {
  if (look.closure) return look.closure;
  const lapels = look.style === "blazer" || look.style === "coat";
  return look.style === "cardigan" ||
    look.style === "waistcoat" ||
    (lapels && look.closed)
    ? "buttons"
    : "none";
}

// What a piece starts as when its kind is switched.
const KINDS: Record<string, Cut> = {
  pants: {
    draw: "pants",
    leg: "straight",
    length: "full",
    denim: false,
    finish: "none",
  },
  skirt: { draw: "skirt", shape: "aline", length: "knee" },
  dress: {
    draw: "dress",
    neck: "scoop",
    sleeve: "none",
    fit: "fitted",
    shape: "aline",
    length: "knee",
    knit: false,
  },
  jumpsuit: {
    draw: "jumpsuit",
    neck: "scoop",
    sleeve: "none",
    leg: "straight",
    length: "full",
  },
  set: {
    draw: "set",
    neck: "crew",
    sleeve: "long",
    fit: "regular",
    bottom: "trousers",
    leg: "straight",
    buttons: false,
  },
  swimsuit: { draw: "swim", style: "onepiece", neck: "scoop", rise: "low" },
  bikini: { draw: "swim", style: "bikini", neck: "straps", rise: "low" },
};

const KNITS = new Set<string>(["knit", "cable", "ribbed"]);
const FLAGS = new Set([
  "boned",
  "buttons",
  "hood",
  "sleeves",
  "closed",
  "belted",
  "trim",
  "bow",
  "contrast",
  "clear",
]);
const NO_SLEEVES = new Set<string>([
  "straps",
  "halter",
  "oneshoulder",
  "strapless",
]);

/** Sets one detail exactly as asked, if this piece has it and offers the choice. */
function set(look: Look, key: string, value: string): Look {
  const detail = detailsFor(look).find((each) => each.key === key);
  if (!detail || detail.value === value) return look;
  if (key === "color")
    return HEX.test(value)
      ? { ...look, color: value.toLowerCase(), colorKnown: true }
      : look;
  if (!detail.choices.some((choice) => choice.value === value)) return look;
  const next = { ...look } as Record<string, unknown>;
  if (key === "kind") {
    const { name, brand, under, color, colorKnown, print, material } = look;
    const paint = { color, colorKnown, print, material };
    const kept = { name, brand, under, ...paint };
    const cut: Record<string, unknown> = { ...KINDS[value] };
    // A dress that becomes a jumpsuit keeps its neckline and sleeves. What is
    // swum in has its own, and hands neither on.
    if (look.draw !== "swim" && cut.draw !== "swim")
      for (const shared of ["neck", "sleeve"])
        if (shared in cut && shared in look)
          cut[shared] = (look as Record<string, unknown>)[shared];
    if ("denim" in cut) cut.denim = material === "denim";
    if ("knit" in cut) cut.knit = KNITS.has(material ?? "");
    return clean({ ...kept, ...cut }) as Look;
  }
  if (key === "print" || key === "material") {
    if (value === "none") delete next[key];
    else next[key] = value;
    if (key === "material") {
      if ("knit" in next) next.knit = KNITS.has(value);
      if ("denim" in next) next.denim = value === "denim";
    }
    return next as Look;
  }
  next[key] = FLAGS.has(key) ? value === "yes" : value;
  return next as Look;
}

const clean = (object: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(object).filter(([, value]) => value !== undefined),
  );

/**
 * Changes one detail the way a person means it. Choices that cannot go
 * together adjust each other: a halter has no sleeves, a cape has none either.
 */
export function change(look: Look, key: string, value: string): Look {
  let next = set(look, key, value);
  if (next === look) return look;
  if (key === "neck" && NO_SLEEVES.has(value))
    next = set(next, "sleeve", "none");
  if (key === "sleeve" && value !== "none" && "neck" in next)
    if (NO_SLEEVES.has(next.neck)) next = set(next, "neck", "scoop");
  if (key === "boned" && value === "yes") {
    next = set(next, "fit", "fitted");
    if (next.draw === "top" && next.length === "waist")
      next = set(next, "length", "crop");
  }
  if (key === "style" && value === "cape") next = set(next, "sleeves", "no");
  // A quarter-zip stands up at the neck; a collar has its own buttons.
  if (key === "closure" && value === "halfzip")
    next = set(next, "neck", "turtle");
  return next;
}

/** A piece as its name reads, with a person's changes on top. */
export function withChanges(look: Look, changes?: Changes | null): Look {
  if (!changes) return look;
  let next = changes.kind ? set(look, "kind", changes.kind) : look;
  // Twice, because one choice can bring another: only trousers have a leg.
  for (const { key } of [...detailsFor(next), ...detailsFor(next)])
    if (key !== "kind" && key in changes) next = set(next, key, changes[key]);
  return next;
}

/** What differs between a piece as its name reads and as a person set it. */
export function changesBetween(read: Look, edited: Look): Changes {
  const kind = detailsFor(edited).find((each) => each.key === "kind")?.value;
  const base = kind ? set(read, "kind", kind) : read;
  const before = new Map(
    detailsFor(base).map((detail) => [detail.key, detail.value]),
  );
  const changes: Changes = {};
  if (base !== read && kind) changes.kind = kind;
  for (const { key, value } of detailsFor(edited))
    if (key !== "kind" && before.get(key) !== value && value !== "")
      changes[key] = value;
  return changes;
}

/** Reads changes kept as JSON, dropping anything that is not plain text. */
export function readChanges(value: unknown): Changes | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value).filter(
    (entry): entry is [string, string] =>
      typeof entry[1] === "string" &&
      entry[1].length <= (entry[0] === "is" ? 120 : 24),
  );
  if (entries.length === 0) return null;
  const changes: Changes = Object.fromEntries(entries.slice(0, 24));
  // Before a top could have a zip it only had buttons, or none.
  if (changes.buttons && !changes.closure)
    changes.closure = changes.buttons === "yes" ? "buttons" : "none";
  return changes;
}

/** What a thing is, whatever someone calls it: "The fluffy one" is a coat. */
export const plainName = (thing: { name: string; look?: unknown }): string =>
  readChanges(thing.look)?.is ?? thing.name;

/**
 * How to draw a piece: its name read for cut, colour, pattern and material,
 * then whatever a person changed. Null when the piece is not drawn.
 */
export function lookWith(
  name: string,
  slot: CroquisSlot,
  changes?: unknown,
): Look | null {
  const changed = readChanges(changes);
  const read = lookFor(changed?.is ?? name, slot);
  if (!read || !changed) return read;
  const look = withChanges(read, changed);
  return changed.is ? { ...look, name, is: changed.is } : look;
}

/** One line that says what was understood: "Black · cable knit · turtleneck". */
export function summaryOf(look: Look): string {
  const label = (key: string) => {
    const detail = detailsFor(look).find((each) => each.key === key);
    return detail?.choices.find((choice) => choice.value === detail.value)
      ?.label;
  };
  const parts: (string | undefined)[] = [];
  if (look.colorKnown) parts.push(label("color"));
  if (look.print) parts.push(label("print"));
  if (look.material) parts.push(label("material"));
  switch (look.draw) {
    case "top":
      if (look.boned) parts.push("Corset");
      parts.push(label("neck"), label("fit"), label("length"));
      break;
    case "pants":
      parts.push(label("leg"), label("length"));
      break;
    case "skirt":
      parts.push(label("shape"), label("length"));
      break;
    case "dress":
      parts.push(label("shape"), label("length"), label("neck"));
      break;
    case "jumpsuit":
      parts.push(label("neck"), label("leg"));
      break;
    case "set":
      parts.push("Two-piece", label("neck"), label("bottom"));
      break;
    case "swim":
      parts.push(label("kind"), label("neck"));
      break;
    case "outer":
      parts.push(label("style"), label("length"));
      break;
    case "shoes":
    case "bag":
      parts.push(label("style"));
      break;
    case "tights":
    case "socks":
      parts.push(label("height"));
      break;
    case "accessory":
      parts.push(EXTRAS[look.style].label);
      break;
  }
  return parts.filter(Boolean).join(" · ");
}
