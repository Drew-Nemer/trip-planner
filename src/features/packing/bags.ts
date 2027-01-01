import {
  Backpack,
  Box,
  Briefcase,
  Footprints,
  Gem,
  Handbag,
  type LucideIcon,
  Luggage,
  Package,
  ShoppingBag,
  Sparkles,
  SquareDashed,
  WalletMinimal,
} from "lucide-react";
import { Hanger } from "@/components/icons";
import type { Bag, Person } from "@/lib/database.types";

/**
 * The kinds of bag, in the order they are offered. A kind gives a bag its
 * picture and the pockets it usually has, so a new bag is useful at once.
 */
export const BAG_KINDS = {
  suitcase: { label: "Suitcase", icon: Luggage, pockets: ["Lid"] },
  carry_on: { label: "Carry-on", icon: Briefcase, pockets: ["Front pocket"] },
  backpack: {
    label: "Backpack",
    icon: Backpack,
    pockets: ["Front pocket", "Laptop sleeve"],
  },
  duffel: { label: "Duffel", icon: ShoppingBag, pockets: [] },
  tote: { label: "Tote", icon: ShoppingBag, pockets: [] },
  handbag: { label: "Purse", icon: Handbag, pockets: [] },
  toiletry: { label: "Toiletry bag", icon: Sparkles, pockets: [] },
  garment: { label: "Garment bag", icon: Hanger, pockets: [] },
  zip_bag: { label: "Zip bag", icon: SquareDashed, pockets: [] },
  cube: { label: "Packing cube", icon: Box, pockets: [] },
  pouch: { label: "Pouch", icon: WalletMinimal, pockets: [] },
  shoe_bag: { label: "Shoe bag", icon: Footprints, pockets: [] },
  jewelry: { label: "Jewelry case", icon: Gem, pockets: [] },
  other: { label: "Something else", icon: Package, pockets: [] },
} satisfies Record<
  string,
  { label: string; icon: LucideIcon; pockets: string[] }
>;

export type BagKind = keyof typeof BAG_KINDS;
export const BAG_KIND_VALUES = Object.keys(BAG_KINDS) as [
  BagKind,
  ...BagKind[],
];

/** The ones to carry, in the order "Add a bag" shows them. */
export const TO_CARRY = [
  "suitcase",
  "carry_on",
  "duffel",
  "backpack",
  "tote",
  "handbag",
  "toiletry",
  "garment",
] as const satisfies BagKind[];

/** The small bags that go inside a big one, in the order they are offered. */
export const ORGANIZERS = [
  "zip_bag",
  "cube",
  "pouch",
  "shoe_bag",
  "jewelry",
  "toiletry",
] as const satisfies BagKind[];

/** Whether it is a bag to sort with. */
export function isOrganizer(bag: Pick<Bag, "kind">): boolean {
  const kind = readKind(bag.kind);
  return ORGANIZERS.some((one) => one === kind);
}

/** Clothes hang in it, on hangers. */
export const isGarmentBag = (bag: Pick<Bag, "kind">) =>
  readKind(bag.kind) === "garment";

/**
 * Whether it can lie in another bag. A garment bag can, folded over, or it is
 * carried by its hanger. Such a bag holds things and never bags.
 */
export const goesInBag = (bag: Pick<Bag, "kind">) =>
  isOrganizer(bag) || isGarmentBag(bag);

/** A bag that is coming, and the one it lies in when it does. */
export type BagOnTrip = Bag & { inside: string | null };

/**
 * The bags of a trip, each with the bag it lies in. That goes one deep: only
 * a small bag lies in another, and never in one like it. A bag whose kind was
 * changed since goes by itself, so its things are always in sight.
 */
export function asPacked(
  bags: Bag[],
  coming: { bag_id: string; inside: string | null }[],
): BagOnTrip[] {
  const around = new Map(coming.map((row) => [row.bag_id, row.inside]));
  const here = bags.filter((bag) => around.has(bag.id));
  return here.map((bag) => {
    const inside = here.find((one) => one.id === around.get(bag.id));
    const fits = inside && goesInBag(bag) && !goesInBag(inside);
    return { ...bag, inside: fits ? inside.id : null };
  });
}

/** The bags that go by themselves. */
export const standing = (bags: BagOnTrip[]) =>
  bags.filter((bag) => !bag.inside);

/** The bags that lie in this one. */
export const insideOf = (bags: BagOnTrip[], id: string) =>
  bags.filter((bag) => bag.inside === id);

/** A bag and the ones in it: what is in those is in the bag. */
export const withInside = (bags: BagOnTrip[], id: string) =>
  new Set([id, ...insideOf(bags, id).map((bag) => bag.id)]);

/**
 * A bag's own colour, so two suitcases can be told apart. These are colours
 * of things, kept apart from the theme's colours for what is done or left.
 */
export const BAG_COLORS = {
  black: { label: "Black", hex: "#111114" },
  grey: { label: "Grey", hex: "#7c7a78" },
  blue: { label: "Blue", hex: "#426079" },
  teal: { label: "Teal", hex: "#4e8f8f" },
  olive: { label: "Olive", hex: "#7c8a4e" },
  brown: { label: "Brown", hex: "#8a6a52" },
  rose: { label: "Rose", hex: "#a85a74" },
  plum: { label: "Plum", hex: "#7e5685" },
} satisfies Record<string, { label: string; hex: string }>;

export type BagColor = keyof typeof BAG_COLORS;
export const BAG_COLOR_VALUES = Object.keys(BAG_COLORS) as [
  BagColor,
  ...BagColor[],
];

export const MAX_POCKETS = 12;

/** Checked top to bottom, so "toiletry bag" is not read as a plain bag. */
const KIND_WORDS: [BagKind, RegExp][] = [
  ["backpack", /backpack|rucksack|day ?pack/],
  ["carry_on", /carry[- ]?on|cabin|roller/],
  ["duffel", /duff|weekender|holdall|gym bag/],
  ["tote", /tote|beach bag/],
  ["handbag", /purse|handbag|clutch|crossbody|shoulder bag/],
  ["toiletry", /toiletr|dopp|wash ?bag|make-?up|cosmetic/],
  ["zip_bag", /zip[- ]?(lock|loc\b|bag)|liquids/],
  ["cube", /\bcubes?\b/],
  ["shoe_bag", /shoe ?(bag|pouch)/],
  ["jewelry", /jewel/],
  ["pouch", /pouch/],
  ["garment", /garment|suit bag|dress bag/],
  ["suitcase", /suitcase|luggage|checked|case\b/],
];

/** Works out what sort of bag a name means, so naming one is enough. */
export function guessBagKind(name: string): BagKind {
  const text = name.toLowerCase();
  return KIND_WORDS.find(([, words]) => words.test(text))?.[0] ?? "suitcase";
}

/**
 * A saved kind, read kindly: "carry-on" is a carry-on however it was written,
 * and a kind nobody knows is something else, never a suitcase.
 */
export function readKind(kind: string): BagKind {
  const known = kind
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return known in BAG_KINDS ? (known as BagKind) : "other";
}

export function bagKind(bag: Pick<Bag, "kind">) {
  return BAG_KINDS[readKind(bag.kind)];
}

const KIND_NAMES = new Set(
  Object.values(BAG_KINDS).map(({ label }) => label.toLowerCase()),
);

/** A bag in a sentence: "the suitcase", or the name someone gave it. */
export function bagInWords({ name }: Pick<Bag, "name">): string {
  const lower = name.trim().toLowerCase();
  return KIND_NAMES.has(lower) ? `the ${lower}` : name;
}

/** What a new one is made in, so that a few of them can be told apart. */
const NEW_COLORS: Partial<Record<BagKind, (BagColor | null)[]>> = {
  cube: ["blue", "rose", "teal", "olive", "plum", "grey", "brown", "black"],
  toiletry: ["olive", "rose", "blue", "plum", "teal", "brown", "grey"],
  pouch: ["brown", "teal", "rose", "olive", "blue", "plum", "grey"],
  jewelry: ["plum", "blue", "rose", "teal", "black"],
  zip_bag: [null],
};
/** The first of its kind is as it is drawn, the next ones are not. */
const NEW_COLOR = [null, "blue", "rose", "teal", "olive", "plum"] as const;

/**
 * A new bag made with one tap: named after its kind, "Packing cube 2" when
 * there is one already, in a colour none of that kind has yet.
 */
export function newBag(
  kind: BagKind,
  saved: Pick<Bag, "name" | "kind" | "color">[],
) {
  const { label, pockets } = BAG_KINDS[kind];
  const names = new Set(saved.map((bag) => bag.name.toLowerCase()));
  let name: string = label;
  for (let at = 2; names.has(name.toLowerCase()); at++) name = `${label} ${at}`;
  const colors = NEW_COLORS[kind] ?? NEW_COLOR;
  const used = new Set(
    saved
      .filter((bag) => readKind(bag.kind) === kind)
      .map((bag) => bag.color as BagColor | null),
  );
  const color = colors.find((one) => !used.has(one)) ?? colors[0];
  return { name, kind, color, pockets: [...pockets] };
}

/** The colour to draw a bag's picture in; plain ink when none is chosen. */
export function bagHex(bag: Pick<Bag, "color">): string | undefined {
  return BAG_COLORS[bag.color as BagColor]?.hex;
}

/**
 * A pocket list as typed, "Lid, front pocket", tidied into names: trimmed,
 * no blanks, no repeats, and no more than a bag can hold.
 */
export function parsePockets(input: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const raw of input.split(/[,;\n]+/)) {
    const name = raw.trim().slice(0, 40);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    names.push(name);
  }
  return names.slice(0, MAX_POCKETS);
}

/** "Ava's" in front of a bag when the list mixes people's bags. */
export function bagOwner(bag: Bag, people: Person[]): string | null {
  return people.find((person) => person.id === bag.person_id)?.name ?? null;
}

/**
 * Bags in the order they are shown: each person's, then shared, by name, and
 * right after a bag the ones that lie in it.
 */
export function sortBags<Some extends Bag & { inside?: string | null }>(
  bags: Some[],
  people: Person[],
): Some[] {
  const rank = (bag: Bag) => {
    const index = people.findIndex((person) => person.id === bag.person_id);
    return index === -1 ? people.length : index;
  };
  const sorted = [...bags].sort(
    (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name),
  );
  const isIn = (bag: Some, around: Some) => bag.inside === around.id;
  return sorted
    .filter((bag) => !sorted.some((around) => isIn(bag, around)))
    .flatMap((bag) => [bag, ...sorted.filter((one) => isIn(one, bag))]);
}
