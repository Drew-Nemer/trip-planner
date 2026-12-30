import type { PackingCategory, PackingItem } from "@/lib/database.types";

/** When a medicine or supplement is taken. */
export const WHEN = {
  morning: "Morning",
  evening: "Evening",
  both: "Morning and evening",
  as_needed: "When needed",
} as const;
export const WHEN_VALUES = Object.keys(WHEN) as [
  keyof typeof WHEN,
  ...(keyof typeof WHEN)[],
];

/** The spots of a room someone looks through before leaving it. */
export const SPOTS = [
  "plug",
  "bathroom",
  "bed",
  "closet",
  "safe",
  "fridge",
] as const;

/** Facts only some kinds of item have, stored together on the item. */
export type ItemDetails = {
  /** Health: when it is taken. */
  when?: keyof typeof WHEN;
  /** Stays with you on the way, never in a checked bag. */
  keep_close?: true;
  /** Needs charging the night before leaving. */
  charge?: true;
  /** Goes in last, on the morning of leaving: still in use until then. */
  last?: true;
  /** Who it is a gift for. */
  for?: string;
  /** Where it was in the room, when that is not where such a thing usually is. */
  spot?: (typeof SPOTS)[number];
};

const yes = (value: unknown) => (value === true ? value : undefined);

const oneOf = <T extends string>(all: readonly T[], value: unknown) =>
  all.find((one) => one === value);

function shortText(value: unknown): string | undefined {
  const text = typeof value === "string" ? value.trim() : "";
  return text.length <= 40 && text ? text : undefined;
}

/**
 * An item's extra facts, read safely whatever is stored: a fact that makes no
 * sense and one nobody knows are left out. It is written out rather than
 * checked with zod, which would send all of zod to the phone for this alone.
 */
export function detailsOf(item: Pick<PackingItem, "details">): ItemDetails {
  const said = (item.details ?? {}) as Record<string, unknown>;
  const details: ItemDetails = {
    when: oneOf(WHEN_VALUES, said.when),
    keep_close: yes(said.keep_close),
    charge: yes(said.charge),
    last: yes(said.last),
    for: shortText(said.for),
    spot: oneOf(SPOTS, said.spot),
  };
  return Object.fromEntries(
    Object.entries(details).filter(([, value]) => value !== undefined),
  );
}

/**
 * The words that say what a thing is, for its picture and its place in a list:
 * its name, unless that is one of her own. A coat called "The fluffy one" has
 * what it was called before kept with its look: see `calledNow`. The same as
 * `plainName`, without the drawing code that comes along with that.
 */
export function whatItIs(item: { name: string; look?: unknown }): string {
  const { is } = (item.look ?? {}) as { is?: unknown };
  return typeof is === "string" && is ? is : item.name;
}

/** The questions the edit panel can ask beyond name, amount, owner and bag. */
export type ItemField = "size" | "worn" | keyof ItemDetails;

/**
 * Which of them fit each kind of thing. A wallet has no size and a sweater
 * is not taken in the morning, so each kind is only asked what applies.
 */
export const FIELDS_FOR: Record<PackingCategory, ItemField[]> = {
  documents: ["keep_close"],
  health: ["when", "keep_close"],
  clothing: ["size", "worn"],
  shoes: ["size", "worn"],
  accessories: ["worn"],
  beauty: [],
  toiletries: [],
  electronics: ["charge", "keep_close"],
  gear: [],
  other: [],
};

/** Fits anything: a toothbrush goes in last, and any souvenir can be a gift. */
const ANY: ItemField[] = ["last", "for", "spot"];

export const asksFor = (category: PackingCategory, field: ItemField) =>
  ANY.includes(field) || FIELDS_FOR[category].includes(field);

/** Keeps only the facts that fit the item's kind. */
export function detailsFor(
  category: PackingCategory,
  details: ItemDetails,
): ItemDetails {
  return Object.fromEntries(
    Object.entries(details).filter(
      ([key, value]) =>
        value !== undefined && asksFor(category, key as ItemField),
    ),
  );
}

/** What is known about a thing, with some of it changed: null takes it away. */
export function withFacts(
  item: Pick<PackingItem, "details">,
  category: PackingCategory,
  facts: Facts,
): ItemDetails {
  const changed = Object.entries(facts).map(([key, value]) => [
    key,
    value || undefined,
  ]);
  return detailsFor(category, {
    ...detailsOf(item),
    ...Object.fromEntries(changed),
  });
}
export type Facts = {
  when?: ItemDetails["when"] | null;
  keep_close?: boolean;
  charge?: boolean;
  last?: boolean;
  for?: string | null;
};

/** The facts as a few words for the row: "Morning", "Keep with me". */
export function detailTags(
  item: Pick<PackingItem, "category" | "details">,
): string[] {
  const details = detailsFor(item.category, detailsOf(item));
  return [
    details.for && `For ${details.for}`,
    details.when && WHEN[details.when],
    details.keep_close && "Keep with me",
    details.charge && "Charge the night before",
    details.last && "Last thing",
  ].filter((tag): tag is string => Boolean(tag));
}
