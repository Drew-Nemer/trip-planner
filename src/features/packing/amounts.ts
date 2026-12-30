// How many of a thing to pack for a trip of a given length, so nobody has to
// count socks. Pure functions: nothing here reads the database or the screen.
//
// The three kinds of rule (a fixed number, so many a day up to a cap, one for
// every so many days) and the way laundry shortens a trip are adapted from two
// MIT-licensed projects. Their notices are in THIRD_PARTY_NOTICES.md.
//   Duffel, Copyright (c) 2026 Tyler Class: src/shared/logic/quantity.ts
//   Josh Approved packing-list, Copyright (c) 2026 Josh Williams:
//   computeQuantity in src/data/trip.ts

/** The most the packing list accepts for one item. */
const MOST = 99;

export type AmountRule =
  /** Always this many, however long the trip. */
  | { fixed: number }
  /** So many for each day, plus spares, never more than `max`. */
  | { perDay: number; spare?: number; max?: number }
  /** One for every so many days, rounded up so the list never leaves you short. */
  | { everyDays: number; max?: number };

export type TripLength = {
  /** Days away, counting the day of leaving and the day of coming home. */
  days: number;
  /** When there is a washing machine: wash every so many days. */
  washEvery?: number | null;
};

/** A daily thing with two spares, such as medication or contact lenses. */
export const DAILY_WITH_SPARES: AmountRule = { perDay: 1, spare: 2 };

/**
 * The number to pack. Laundry shortens the trip to the days between washes.
 * The answer is always a whole number from 1 to 99.
 */
export function amountFor(rule: AmountRule, trip: TripLength): number {
  const days = Math.max(1, Math.floor(trip.days));
  const worn =
    trip.washEvery && trip.washEvery > 0
      ? Math.min(days, Math.floor(trip.washEvery))
      : days;
  let amount: number;
  if ("fixed" in rule) {
    amount = rule.fixed;
  } else if ("perDay" in rule) {
    // Round away float noise first: 0.1 × 30 is 3.0000000000000004.
    amount = Math.ceil(
      Math.round((rule.perDay * worn + (rule.spare ?? 0)) * 1e6) / 1e6,
    );
    if (rule.max !== undefined) amount = Math.min(amount, rule.max);
  } else {
    amount = Math.ceil(worn / Math.max(1, rule.everyDays));
    if (rule.max !== undefined) amount = Math.min(amount, rule.max);
  }
  return Math.min(Math.max(amount, 1), MOST);
}

// Checked top to bottom, so the more specific names come first: "wool socks"
// are counted as warm socks before "socks" could count them, and a "sports
// bra" before "bra".
const RULES: [string[], AmountRule][] = [
  [
    ["wool sock", "ski sock", "hiking sock", "thermal sock", "warm sock"],
    { perDay: 1, max: 5 },
  ],
  [
    ["sock", "underwear", "undies", "brief", "boxer", "panties", "knickers"],
    { perDay: 1, spare: 1, max: 10 },
  ],
  [["thong", "undershirt"], { perDay: 1, spare: 1, max: 10 }],
  [["sports bra"], { everyDays: 2, max: 4 }],
  [["bra", "bralette"], { everyDays: 3, max: 4 }],
  [
    ["base layer", "thermal", "long underwear", "long john"],
    { everyDays: 2, max: 3 },
  ],
  [["tights", "pantyhose", "stocking", "hosiery"], { everyDays: 2, max: 4 }],
  [
    ["t-shirt", "tshirt", "tee", "top", "shirt", "blouse", "tank"],
    { perDay: 1, max: 7 },
  ],
  [
    ["pants", "trousers", "jeans", "leggings", "joggers", "chinos"],
    { everyDays: 2, max: 4 },
  ],
  [
    ["pajamas", "pyjamas", "pjs", "pj", "sleepwear", "nightgown", "nightie"],
    { everyDays: 3, max: 2 },
  ],
  [
    ["sweater", "jumper", "hoodie", "sweatshirt", "cardigan"],
    { everyDays: 3, max: 3 },
  ],
  [["diaper", "nappy", "nappies"], { perDay: 5 }],
];

// A garment word inside the name of something else: "jumper cables", a "sock
// liner", a "diaper bag". And outer pairs that one of is enough: "snow pants".
const NOT_COUNTED =
  /\b(cables?|chargers?|bags?|cases?|liners?|hangers?|cream|wipes|detergent|(snow|ski|rain|waterproof) (pants|trousers))\b/i;

const MATCHERS = RULES.map(
  ([words, rule]) =>
    [
      // Whole words only, with an optional plural: "top" must not match "laptop".
      new RegExp(`\\b(${words.join("|")})(s|es)?\\b`, "i"),
      rule,
    ] as const,
);

/**
 * The rule for a named thing, or null when it is something people bring one
 * of, such as a coat or a charger.
 */
export function amountRuleFor(name: string): AmountRule | null {
  if (NOT_COUNTED.test(name)) return null;
  return MATCHERS.find(([pattern]) => pattern.test(name))?.[1] ?? null;
}

/**
 * How many of a named thing to suggest for this trip, or null when the name
 * says nothing about amounts. Use it only when the person typed no number:
 * a number they typed, or changed by hand later, always wins.
 */
export function suggestedAmount(name: string, trip: TripLength): number | null {
  const rule = amountRuleFor(name);
  return rule ? amountFor(rule, trip) : null;
}

// What is worn once and taken several of. One of a sweater is one sweater.
const IN_NUMBERS =
  /\b(socks?|undies|underwear|briefs?|boxers?|panties|knickers|thongs?|bras?|bralettes?|undershirts?|camis?(oles?)?|tights|pantyhose|stockings?|t-?shirts?|tees?|tank( ?top)?s?|diapers?|napp(y|ies))\b/i;

/** Whether "How many?" is a question that makes sense for this thing. */
export const takenInNumbers = ({ name }: { name: string }): boolean =>
  IN_NUMBERS.test(name) && !NOT_COUNTED.test(name);
