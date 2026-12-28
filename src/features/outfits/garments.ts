import type { GarmentSlot, PackingItem } from "@/lib/database.types";
import { brandSlot } from "./croquis/brands";

export type Slot = GarmentSlot;

/** Where a piece sits in an outfit, listed head to toe. */
export const SLOTS: Record<Slot, string> = {
  beauty: "Hair & beauty",
  layer: "Layers",
  dress: "Dress",
  top: "Top",
  bottom: "Bottom",
  under: "Underneath",
  shoes: "Shoes",
  bag: "Bag",
  accessory: "Accessories",
  extra: "Also bringing",
};

export const SLOT_VALUES = Object.keys(SLOTS) as Slot[];

// "Bikini" and "pajamas" are the whole thing, unless only half is named.
const NOT_HALF =
  "(?!s? (?:tops?|shirts?|tee|bottoms?|briefs?|pants|trousers|shorts))";

// Checked in order: a "sweater dress" is a dress, a "puffer vest" a layer.
// Each word is a pattern, so it can say what must not follow it: "dress"
// is not the start of "dress shirt".
const KEYWORDS: [Slot, string[]][] = [
  [
    "bag",
    [
      "purse",
      "clutch",
      "handbag",
      "tote",
      "crossbody",
      "backpack",
      "bag",
      "satchel",
      "wristlet",
      "duffel",
      "duffle",
      "weekender",
      "fanny pack",
    ],
  ],
  [
    "shoes",
    [
      "shoe",
      "boot",
      "sneaker",
      "sandal",
      "heel",
      "slipper",
      "loafer",
      "flats",
      "pump",
      "mule",
      "clog",
      "stiletto",
      "wedge",
      "platform",
      "slide",
      "croc",
      "bootie",
      "espadrille",
      "moccasin",
      "mary jane",
      "high-top",
      "high top",
      "flip flop",
      "flip-flop",
      "trainers",
    ],
  ],
  [
    "dress",
    [
      "dress(?! (?:shirt|pants|trousers|socks))",
      "(?<!dressing )gown",
      "nightgown",
      "nightie",
      "nightdress",
      "nightshirt",
      "cover-?up",
      "[ck]aftan",
      "jumpsuit",
      "romper",
      "playsuit",
      "onesie",
      "catsuit",
      "overall",
      "dungaree",
      "bibs",
      "(?:snow|ski) bib",
      "snow ?suit",
      "ski suit",
      "wetsuit",
      "swim ?suit",
      "swimwear",
      "(?:bathing|swimming) (?:suit|costume)",
      "one-piece(?! shapewear)",
      "monokini",
      `(?:bikini|tankini)${NOT_HALF}`,
      `(?:pajama|pyjama|pj|jammie)${NOT_HALF}`,
      "sleepwear",
      "loungewear",
      "tracksuit",
      "sweatsuit",
      "pantsuit",
      "suit(?! (?:jacket|coat|vest|shirt|pants|trousers|skirt))",
      "set",
    ],
  ],
  [
    "under",
    [
      "bra",
      "bralette",
      "underwear",
      "undies",
      "lingerie",
      "(?<!swim )brief",
      "boxer",
      "knickers",
      "panties",
      "thong",
      "shapewear",
      "slip",
      "tights",
      "stocking",
      "pantyhose",
      "panty hose",
      "hosiery",
      "nylons",
      "sock",
      "thermal",
      "base layer",
      "long johns",
      "camisole",
      "cami",
    ],
  ],
  [
    "layer",
    [
      "jacket",
      "coat",
      "parka",
      "puffer",
      "blazer",
      "cardigan",
      "vest",
      "fleece(?!.*(?:leggings|pants|joggers|tights|socks))",
      "hoodie",
      "shacket",
      "poncho",
      "shawl",
      "robe",
      "bathrobe",
      "dressing gown",
      "raincoat",
      "peacoat",
      "overcoat",
      "trench",
      "bomber",
      "anorak",
      "windbreaker",
      "kimono",
      "duster",
      "cape",
      "bolero",
      "gilet",
      "wrap(?! (?:skirt|top|blouse))",
    ],
  ],
  [
    "bottom",
    [
      "pants",
      "jeans",
      "skirt",
      "shorts",
      "leggings",
      "trousers",
      "sweatpants",
      "sweats",
      "bottoms",
      "(?:swim )?trunks",
      "swim brief",
      "board ?shorts",
      "sarong",
      "joggers",
      "slacks",
      "skort",
      "culotte",
      "chino",
      "capri",
      "khakis",
      "cords",
    ],
  ],
  [
    "top",
    [
      "shirt",
      "tee",
      "t-shirt",
      "top",
      "blouse",
      "sweater",
      "turtleneck",
      "tank",
      "polo",
      "sweatshirt",
      "crewneck",
      "henley",
      "tunic",
      "rash ?guard",
      "bodysuit",
      "corset",
      "bustier",
      "bandeau",
      "halter",
      "pullover",
      "jumper",
      "flannel",
      "button-down",
      "button-up",
    ],
  ],
  [
    "accessory",
    [
      "necklace",
      "earring",
      "hoop",
      "stud",
      "pendant",
      "choker",
      "bangle",
      "anklet",
      "bracelet",
      "ring",
      "watch",
      "belt",
      "scarf",
      "scarves",
      "beret",
      "ear ?muff",
      "head ?scarf",
      "head ?scarves",
      "hijab",
      "kerchief",
      "fedora",
      "ushanka",
      "snapback",
      "bandana",
      "glasses",
      "brooch",
      "hat",
      "beanie",
      "cap",
      "glove",
      "mitten",
      "sunglasses",
      "jewelry",
      "jewellery",
      "headband",
      "tie",
    ],
  ],
];

const MATCHERS = KEYWORDS.map(
  ([slot, words]) =>
    [slot, new RegExp(`\\b(${words.join("|")})(s|es)?\\b`, "i")] as const,
);

/** Where a name alone says a piece is worn, if it says. */
export function slotByName(name: string): Slot | null {
  return MATCHERS.find(([, pattern]) => pattern.test(name))?.[0] ?? null;
}

/**
 * Where a piece typed under one part of an outfit goes: where its name says,
 * or where its brand is known for ("Levi's" are jeans), or where it was typed.
 */
export function slotTyped(name: string, under: Slot): Slot {
  return slotByName(name) ?? brandSlot(name) ?? under;
}

// A brand only decides for things that are worn: "Travel docs" are papers.
const WORN = new Set(["clothing", "shoes", "accessories", "other"]);

/**
 * Where a piece belongs in an outfit: where someone said it goes, or else
 * worked out from its name and category.
 */
export function slotFor(
  item: Pick<PackingItem, "name" | "category"> & { slot?: Slot | null },
): Slot {
  if (item.slot) return item.slot;
  if (item.category === "beauty") return "beauty";
  const byName = slotByName(item.name);
  if (byName) return byName;
  const byBrand = WORN.has(item.category) && brandSlot(item.name);
  if (byBrand) return byBrand;
  if (item.category === "shoes") return "shoes";
  if (item.category === "accessories") return "accessory";
  if (item.category === "clothing") return "top";
  return "extra";
}

/** Common pieces, offered as suggestions while typing. */
export const GARMENT_SUGGESTIONS = [
  "White tee",
  "Black tee",
  "Button-down shirt",
  "Silk blouse",
  "Tank top",
  "Bodysuit",
  "Tube top",
  "Corset top",
  "Halter top",
  "Cowl neck top",
  "Turtleneck",
  "Knit sweater",
  "Cashmere sweater",
  "Cardigan",
  "Hoodie",
  "Blazer",
  "Denim jacket",
  "Leather jacket",
  "Puffer jacket",
  "Wool coat",
  "Trench coat",
  "Blue jeans",
  "Black jeans",
  "Wide-leg pants",
  "Trousers",
  "Leggings",
  "Mini skirt",
  "Midi skirt",
  "Pencil skirt",
  "Pleated skirt",
  "Maxi skirt",
  "Shorts",
  "Slip dress",
  "Bodycon dress",
  "Sweater dress",
  "Maxi dress",
  "Little black dress",
  "Jumpsuit",
  "Matching set",
  "Swimsuit",
  "Bikini",
  "Swim trunks",
  "Cover-up",
  "Pajamas",
  "Nightgown",
  "Robe",
  "Tights",
  "Wool socks",
  "Sneakers",
  "Ankle boots",
  "Knee-high boots",
  "Cowboy boots",
  "Snow boots",
  "Heels",
  "Loafers",
  "Sandals",
  "Crossbody bag",
  "Tote bag",
  "Clutch",
  "Gold hoops",
  "Necklace",
  "Belt",
  "Scarf",
  "Beanie",
  "Gloves",
  "Sunglasses",
];

/** Gentle observations about what an outfit might still want. Never required. */
export function hintsFor(slots: Set<Slot>): string[] {
  if (slots.size === 0) return [];
  const hints: string[] = [];
  if (!slots.has("dress")) {
    if (slots.has("top") && !slots.has("bottom")) hints.push("No bottom yet");
    if (slots.has("bottom") && !slots.has("top")) hints.push("No top yet");
  }
  if (!slots.has("shoes")) hints.push("No shoes yet");
  return hints;
}

/**
 * A piece under a new name. It stays on the part of the body it was on: a
 * name that would read as something else has its old part written down.
 */
export function renamedPiece<
  T extends Pick<PackingItem, "name" | "category"> & { slot?: Slot | null },
>(item: T, name: string): T {
  const part = slotFor(item);
  const next = { ...item, name };
  return slotFor(next) === part ? next : { ...next, slot: part };
}
