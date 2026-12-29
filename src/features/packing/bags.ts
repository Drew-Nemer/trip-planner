import {
  Backpack,
  Briefcase,
  Handbag,
  type LucideIcon,
  Luggage,
  Package,
  ShoppingBag,
  Sparkles,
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
  ["garment", /garment|suit bag|dress bag/],
  ["suitcase", /suitcase|luggage|checked|case\b/],
];

/** Works out what sort of bag a name means, so naming one is enough. */
export function guessBagKind(name: string): BagKind {
  const text = name.toLowerCase();
  return KIND_WORDS.find(([, words]) => words.test(text))?.[0] ?? "suitcase";
}

/** "Carry-on", or "Carry-on 2" when there is one by that name already. */
export function freeName(name: string, taken: readonly string[]): string {
  const known = new Set(taken.map((one) => one.trim().toLowerCase()));
  let free = name;
  for (let n = 2; known.has(free.toLowerCase()); n++) free = `${name} ${n}`;
  return free;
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

/** Bags in the order they are shown: each person's, then shared, by name. */
export function sortBags(bags: Bag[], people: Person[]): Bag[] {
  const rank = (bag: Bag) => {
    const index = people.findIndex((person) => person.id === bag.person_id);
    return index === -1 ? people.length : index;
  };
  return [...bags].sort(
    (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name),
  );
}
