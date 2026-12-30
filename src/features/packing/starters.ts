import type { PackingCategory, PersonSex } from "@/lib/database.types";
import { KITS, starterFromKit } from "./kits";
import { fileItem } from "./words";

/** A named handful of things that usually go together, to pick from. */
export type Starter = {
  key: string;
  label: string;
  items: {
    name: string;
    category: PackingCategory;
    quantity?: number;
    /** What fewer people bring; see `Offer`. */
    extra?: boolean;
  }[];
};

const starter = (
  key: string,
  label: string,
  names: string[],
  more: string[] = [],
): Starter => ({
  key,
  label,
  items: [...names, ...more].map((name) => ({
    name,
    category: fileItem(name).category,
    extra: more.includes(name),
  })),
});

/**
 * The sets offered under the add box. They are the things most often left
 * behind because nobody thinks to write them down.
 */
export const STARTERS: Starter[] = [
  starter("undergarments", "Undergarments", [
    "Underwear",
    "Bras",
    "Socks",
    "Pantyhose",
    "Tights",
    "Shapewear",
    "Strapless bra",
    "Sports bra",
    "Camisole",
    "Slip",
    "Nipple covers",
    "Fashion tape",
    "Pajamas",
  ]),
  starter("toiletries", "Toiletries", [
    "Toiletry bag",
    "Toothbrush",
    "Toothpaste",
    "Floss",
    "Deodorant",
    "Shampoo",
    "Conditioner",
    "Body wash",
    "Face wash",
    "Moisturizer",
    "Sunscreen",
    "Lotion",
    "Lip balm",
    "Razor",
    "Cotton pads",
    "Q-tips",
    "Tampons",
  ]),
  starter(
    "hair",
    "Hair",
    ["Hairbrush", "Blow dryer", "Hair ties"],
    [
      "Straightener",
      "Curling iron",
      "Hot comb",
      "Hot brush",
      "Hair rollers",
      "Heat protectant",
      "Hairspray",
      "Dry shampoo",
      "Hair gel",
      "Mousse",
      "Edge control",
      "Hair oil",
      "Leave-in conditioner",
      "Hair clips",
      "Bobby pins",
      "Bonnet",
      "Wig",
      "Wig cap",
    ],
  ),
  starter(
    "makeup",
    "Makeup",
    [
      "Makeup bag",
      "Makeup remover",
      "Foundation",
      "Concealer",
      "Setting powder",
      "Blush",
      "Eyeshadow",
      "Eyeliner",
      "Mascara",
      "Lipstick",
    ],
    [
      "False lashes",
      "Lip gloss",
      "Setting spray",
      "Makeup brushes",
      "Tweezers",
      "Perfume",
    ],
  ),
  starter(
    "skin",
    "Skin",
    ["Face wash", "Face moisturizer", "Body lotion", "Sunscreen", "Lip balm"],
    [
      "Toner",
      "Serum",
      "Eye cream",
      "Face mask",
      "Face wipes",
      "Hand cream",
      "Cotton pads",
    ],
  ),
  starter(
    "electronics",
    "Electronics",
    [
      "iPhone",
      "Computer",
      "iPad",
      "Phone tripod",
      "Portable charger",
      "Charging blocks",
      "Cables",
      "Headphones",
    ],
    [
      "Selfie stick",
      "Second tripod",
      "Small light",
      "Camera",
      "Camera lens",
      "Memory card",
    ],
  ),
  starter("health", "Health and glasses", [
    "Medication",
    "Vitamins",
    "Pain reliever",
    "Allergy medicine",
    "Band-aids",
    "Glasses",
    "Sunglasses",
    "Contact lenses",
    "Contact solution",
  ]),
];

const BASICS = [
  "Underwear",
  "Bras",
  "Socks",
  "Pajamas",
  "T-shirts",
  "Pants",
  "Sweater",
  "Jacket",
  "Shoes",
  "Toothbrush",
  "Toothpaste",
  "Deodorant",
  "Hairbrush",
  "Skincare",
  "Makeup",
  "Towel",
  "Medications",
  "Supplements",
  "Phone charger",
  "Wallet",
  "ID",
];
const MOSTLY_HERS = ["Bras", "Makeup"];

/**
 * What most people bring, as it would be typed. Bras go on the list of a woman
 * and, among several people, not on that of somebody whose profile leaves it
 * open.
 */
export function basicsFor(sex: PersonSex | null, alone: boolean): string {
  const hers = sex === "female" || (alone && sex !== "male");
  return BASICS.filter((name) => hers || !MOSTLY_HERS.includes(name)).join(
    ", ",
  );
}

/** One thing a ready-made list offers, with the amount for this trip. */
export type Offer = {
  name: string;
  quantity: number;
  /** One is enough for everybody, such as toothpaste. */
  shared: boolean;
  /** Nice to have: kept behind "more ideas" and out of "Add all". */
  extra: boolean;
};

/** A ready-made list: either a kind of trip or one group of things. */
export type ReadyList = { key: string; label: string; offers: Offer[] };

const plain = (list: Starter): ReadyList => ({
  key: list.key,
  label: list.label,
  offers: list.items.map(({ name, quantity = 1, extra = false }) => ({
    name,
    quantity,
    shared: false,
    extra,
  })),
});

/**
 * Every ready-made list, with amounts worked out for a trip of this many
 * days: the groups people forget to write down, and a kit per kind of trip.
 */
export function readyLists(days: number): {
  groups: ReadyList[];
  kits: ReadyList[];
} {
  const trip = { days };
  return {
    groups: STARTERS.map(plain),
    kits: KITS.map((kit) => {
      const names = (list: Starter) =>
        new Set(list.items.map((item) => item.name));
      const usual = names(starterFromKit(kit, { trip, level: 2 }));
      const own = names(starterFromKit(kit, { trip, level: 3, shared: false }));
      const all = starterFromKit(kit, { trip, level: 3 });
      return {
        key: kit.key,
        label: kit.label,
        offers: all.items.map(({ name, quantity = 1 }) => ({
          name,
          quantity,
          shared: !own.has(name),
          extra: !usual.has(name),
        })),
      };
    }),
  };
}

/**
 * The ready-made list that is being named, by the start of any word of it:
 * "toilet" and "makeup" are lists, "the" is not.
 */
export function listNamed(typed: string, days: number): ReadyList | null {
  const query = typed.trim().toLowerCase();
  if (query.length < 3 || query === "the" || query === "and") return null;
  const { groups, kits } = readyLists(days);
  return (
    [...groups, ...kits].find(({ label }) =>
      ` ${label.toLowerCase()}`.includes(` ${query}`),
    ) ?? null
  );
}

/** What the add box would be typed as: "5 Socks, Phone charger". */
export function typedAs(offers: Pick<Offer, "name" | "quantity">[]): string {
  return offers
    .map(({ name, quantity }) => (quantity > 1 ? `${quantity} ${name}` : name))
    .join(", ");
}
