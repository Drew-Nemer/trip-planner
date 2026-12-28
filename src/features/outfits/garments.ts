import type { GarmentSlot, PackingItem } from "@/lib/database.types";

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

// Checked in order: a "sweater dress" is a dress, a "puffer vest" a layer.
const KEYWORDS: [Slot, string[]][] = [
  [
    "bag",
    ["purse", "clutch", "handbag", "tote", "crossbody", "backpack", "bag"],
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
    ],
  ],
  ["dress", ["dress", "gown", "jumpsuit", "romper", "set"]],
  [
    "under",
    [
      "bra",
      "bralette",
      "underwear",
      "undies",
      "panties",
      "thong",
      "shapewear",
      "slip",
      "tights",
      "stocking",
      "sock",
      "thermal",
      "base layer",
      "long johns",
      "camisole",
      "cami",
      "bodysuit",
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
      "fleece",
      "hoodie",
      "shacket",
      "poncho",
      "shawl",
      "wrap",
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
      "joggers",
      "slacks",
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
  "Shorts",
  "Slip dress",
  "Sweater dress",
  "Maxi dress",
  "Little black dress",
  "Jumpsuit",
  "Tights",
  "Wool socks",
  "Sneakers",
  "Ankle boots",
  "Knee-high boots",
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
