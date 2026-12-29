import { z } from "zod";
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

/**
 * Facts only some kinds of item have, stored together on the item. Each one
 * is optional and unknown keys are dropped, so an old row reads as "nothing
 * said".
 */
export const itemDetails = z.object({
  /** Health: when it is taken. */
  when: z.enum(WHEN_VALUES).optional().catch(undefined),
  /** Stays with you on the way, never in a checked bag. */
  keep_close: z.literal(true).optional().catch(undefined),
  /** Needs charging the night before leaving. */
  charge: z.literal(true).optional().catch(undefined),
  /** Goes in last, on the morning of leaving: still in use until then. */
  last: z.literal(true).optional().catch(undefined),
  /** Who it is a gift for. */
  for: z.string().trim().min(1).max(40).optional().catch(undefined),
  /** Where it was in the room, when that is not where such a thing usually is. */
  spot: z.enum(SPOTS).optional().catch(undefined),
});
export type ItemDetails = z.infer<typeof itemDetails>;

/** An item's extra facts, read safely whatever is stored. */
export function detailsOf(item: Pick<PackingItem, "details">): ItemDetails {
  const parsed = itemDetails.safeParse(item.details ?? {});
  return parsed.success ? parsed.data : {};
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
