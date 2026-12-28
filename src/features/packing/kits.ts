// Starter kits by kind of trip: tap "Cold weather" and the things most people
// bring are on the list, with amounts that follow the trip length. Pure data
// and pure functions: nothing here reads the database or the screen.
//
// The kits, their three levels and the "one is enough for the group" flag are
// adapted from the MIT-licensed Josh Approved packing-list, Copyright (c) 2026
// Josh Williams (src/data/trip.ts). Its notice is in THIRD_PARTY_NOTICES.md.
// The categories are ours, and so is the "Snow day" kit.

import type { PackingCategory } from "@/lib/database.types";
import { type AmountRule, amountFor, type TripLength } from "./amounts";

/** 1: can't go without. 2: most people bring it. 3: nice to have. */
export type KitLevel = 1 | 2 | 3;

export type KitRule = {
  level: KitLevel;
  name: string;
  category: PackingCategory;
  /** Left out when one is enough. */
  amount?: AmountRule;
  /** One is enough for everyone travelling together, such as sunscreen. */
  shared?: true;
};

export type Kit = { key: string; label: string; rules: KitRule[] };

export const KITS: Kit[] = [
  {
    key: "basics",
    label: "The basics",
    rules: [
      {
        level: 1,
        name: "Underwear",
        category: "clothing",
        amount: { perDay: 1, spare: 1, max: 10 },
      },
      {
        level: 1,
        name: "Socks",
        category: "clothing",
        amount: { perDay: 1, spare: 1, max: 10 },
      },
      {
        level: 1,
        name: "T-shirts",
        category: "clothing",
        amount: { perDay: 1, max: 7 },
      },
      { level: 1, name: "Toothbrush", category: "toiletries" },
      { level: 1, name: "Toothpaste", category: "toiletries", shared: true },
      { level: 1, name: "Phone charger", category: "electronics" },
      { level: 1, name: "Wallet", category: "documents" },
      { level: 1, name: "Phone", category: "electronics" },
      {
        level: 2,
        name: "Pants",
        category: "clothing",
        amount: { everyDays: 2, max: 4 },
      },
      {
        level: 2,
        name: "Pajamas",
        category: "clothing",
        amount: { everyDays: 3, max: 2 },
      },
      { level: 2, name: "Sweater or hoodie", category: "clothing" },
      { level: 2, name: "Deodorant", category: "toiletries" },
      { level: 2, name: "Shampoo", category: "toiletries", shared: true },
      { level: 2, name: "Body wash", category: "toiletries", shared: true },
      { level: 2, name: "Hairbrush", category: "beauty" },
      { level: 2, name: "Sunglasses", category: "accessories" },
      { level: 2, name: "Water bottle", category: "gear" },
      { level: 2, name: "Headphones", category: "electronics" },
      { level: 2, name: "Keys", category: "documents" },
      { level: 2, name: "Lip balm", category: "toiletries" },
      { level: 3, name: "Razor", category: "toiletries" },
      { level: 3, name: "Floss", category: "toiletries" },
      { level: 3, name: "Nail clippers", category: "beauty", shared: true },
      {
        level: 3,
        name: "Hand sanitizer",
        category: "health",
        shared: true,
      },
      { level: 3, name: "Tissues", category: "toiletries", shared: true },
      { level: 3, name: "Pain relievers", category: "health", shared: true },
      { level: 3, name: "Bandages", category: "health", shared: true },
      { level: 3, name: "Laundry bag", category: "gear" },
      { level: 3, name: "Travel pillow", category: "gear" },
      { level: 3, name: "Earplugs", category: "other" },
      { level: 3, name: "Portable charger", category: "electronics" },
      { level: 3, name: "Watch", category: "accessories" },
    ],
  },
  {
    key: "cold",
    label: "Cold weather",
    rules: [
      { level: 1, name: "Winter coat", category: "clothing" },
      {
        level: 1,
        name: "Thermal base layers",
        category: "clothing",
        amount: { fixed: 2 },
      },
      {
        level: 1,
        name: "Wool socks",
        category: "clothing",
        amount: { perDay: 1, max: 5 },
      },
      { level: 2, name: "Gloves", category: "accessories" },
      { level: 2, name: "Beanie", category: "accessories" },
      { level: 2, name: "Scarf", category: "accessories" },
      {
        level: 2,
        name: "Sweaters",
        category: "clothing",
        amount: { fixed: 2 },
      },
      { level: 2, name: "Insulated boots", category: "shoes" },
      {
        level: 3,
        name: "Hand warmers",
        category: "gear",
        amount: { fixed: 4 },
      },
      { level: 3, name: "Lip balm", category: "toiletries" },
      { level: 3, name: "Rich moisturizer", category: "toiletries" },
      { level: 3, name: "Ear muffs", category: "accessories" },
      { level: 3, name: "Snow pants", category: "clothing" },
      { level: 3, name: "Balaclava", category: "accessories" },
      { level: 3, name: "Thermos", category: "gear" },
    ],
  },
  // Ours, not from Josh Approved: a day on the slopes or in deep snow.
  {
    key: "snow",
    label: "Snow day",
    rules: [
      { level: 1, name: "Ski jacket", category: "clothing" },
      { level: 1, name: "Snow pants", category: "clothing" },
      { level: 1, name: "Waterproof gloves", category: "accessories" },
      {
        level: 1,
        name: "Ski socks",
        category: "clothing",
        amount: { perDay: 1, max: 5 },
      },
      {
        level: 2,
        name: "Base layers",
        category: "clothing",
        amount: { fixed: 2 },
      },
      { level: 2, name: "Fleece mid layer", category: "clothing" },
      { level: 2, name: "Goggles", category: "gear" },
      { level: 2, name: "Neck gaiter", category: "accessories" },
      { level: 2, name: "Snow boots", category: "shoes" },
      { level: 2, name: "Lift pass", category: "documents" },
      { level: 3, name: "Helmet", category: "gear" },
      {
        level: 3,
        name: "Hand warmers",
        category: "gear",
        amount: { fixed: 4 },
      },
      { level: 3, name: "Sunscreen", category: "toiletries", shared: true },
      { level: 3, name: "Lip balm with SPF", category: "toiletries" },
      { level: 3, name: "Swimsuit for the hot tub", category: "clothing" },
      { level: 3, name: "Ice scraper", category: "gear", shared: true },
    ],
  },
  {
    key: "roadtrip",
    label: "Road trip",
    rules: [
      { level: 1, name: "Driver's license", category: "documents" },
      {
        level: 1,
        name: "Phone car mount",
        category: "electronics",
        shared: true,
      },
      {
        level: 1,
        name: "Phone charging cable",
        category: "electronics",
        shared: true,
      },
      { level: 2, name: "Snacks", category: "gear", shared: true },
      { level: 2, name: "Cooler", category: "gear", shared: true },
      {
        level: 2,
        name: "Water bottles",
        category: "gear",
        amount: { fixed: 2 },
        shared: true,
      },
      { level: 2, name: "Sunglasses", category: "accessories" },
      {
        level: 2,
        name: "Vehicle registration",
        category: "documents",
        shared: true,
      },
      {
        level: 2,
        name: "Roadside emergency kit",
        category: "gear",
        shared: true,
      },
      { level: 3, name: "Travel mug", category: "gear" },
      { level: 3, name: "Trash bags", category: "other", shared: true },
      { level: 3, name: "Blanket", category: "gear" },
      { level: 3, name: "Tire pressure gauge", category: "gear", shared: true },
      { level: 3, name: "Jumper cables", category: "gear", shared: true },
      { level: 3, name: "Paper towels", category: "toiletries", shared: true },
      { level: 3, name: "Paper map", category: "other", shared: true },
    ],
  },
  {
    key: "city",
    label: "City",
    rules: [
      { level: 1, name: "Walking shoes", category: "shoes" },
      { level: 1, name: "Day bag", category: "gear" },
      { level: 2, name: "Portable charger", category: "electronics" },
      { level: 2, name: "Water bottle", category: "gear" },
      { level: 2, name: "Light jacket", category: "clothing" },
      { level: 2, name: "Umbrella", category: "accessories", shared: true },
      { level: 3, name: "Anti-theft bag", category: "gear" },
      { level: 3, name: "Transit card", category: "documents" },
      { level: 3, name: "Evening shoes", category: "shoes" },
      { level: 3, name: "Crossbody bag", category: "accessories" },
      { level: 3, name: "Refillable coffee cup", category: "gear" },
    ],
  },
  {
    key: "beach",
    label: "Beach",
    rules: [
      {
        level: 1,
        name: "Swimsuits",
        category: "clothing",
        amount: { fixed: 2 },
      },
      { level: 1, name: "Sunscreen", category: "toiletries", shared: true },
      { level: 2, name: "Beach towel", category: "toiletries" },
      { level: 2, name: "Sandals", category: "shoes" },
      { level: 2, name: "Sunglasses", category: "accessories" },
      { level: 2, name: "Sun hat", category: "accessories" },
      {
        level: 2,
        name: "After-sun or aloe",
        category: "toiletries",
        shared: true,
      },
      { level: 2, name: "Cover-up", category: "clothing" },
      { level: 3, name: "Beach bag", category: "gear" },
      { level: 3, name: "Snorkel set", category: "gear" },
      { level: 3, name: "Waterproof phone pouch", category: "electronics" },
      {
        level: 3,
        name: "Beach umbrella",
        category: "accessories",
        shared: true,
      },
      { level: 3, name: "Cooler", category: "gear", shared: true },
      { level: 3, name: "Beach blanket", category: "gear", shared: true },
      { level: 3, name: "Water shoes", category: "shoes" },
    ],
  },
  {
    key: "hiking",
    label: "Hiking",
    rules: [
      { level: 1, name: "Hiking boots", category: "shoes" },
      {
        level: 1,
        name: "Hiking socks",
        category: "clothing",
        amount: { perDay: 1, max: 5 },
      },
      { level: 1, name: "Water bottle", category: "gear" },
      { level: 1, name: "Daypack", category: "gear" },
      {
        level: 2,
        name: "Trail snacks",
        category: "gear",
        amount: { fixed: 3 },
        shared: true,
      },
      { level: 2, name: "First aid kit", category: "health", shared: true },
      { level: 2, name: "Rain jacket", category: "clothing" },
      {
        level: 2,
        name: "Moisture-wicking shirts",
        category: "clothing",
        amount: { perDay: 1, max: 5 },
      },
      {
        level: 2,
        name: "Hiking pants",
        category: "clothing",
        amount: { everyDays: 3 },
      },
      { level: 2, name: "Sun hat", category: "accessories" },
      { level: 2, name: "Sunscreen", category: "toiletries", shared: true },
      { level: 2, name: "Bug spray", category: "toiletries", shared: true },
      { level: 3, name: "Trekking poles", category: "gear" },
      { level: 3, name: "Headlamp", category: "gear" },
      { level: 3, name: "Map and compass", category: "gear", shared: true },
      { level: 3, name: "Blister kit", category: "health", shared: true },
      { level: 3, name: "Water filter", category: "gear", shared: true },
      { level: 3, name: "Gaiters", category: "gear" },
      { level: 3, name: "Emergency whistle", category: "gear" },
      { level: 3, name: "Electrolyte tablets", category: "health" },
    ],
  },
  {
    key: "formal",
    label: "Dressy night",
    rules: [
      { level: 1, name: "Suit or dress", category: "clothing" },
      { level: 1, name: "Dress shoes", category: "shoes" },
      { level: 2, name: "Dress shirt", category: "clothing" },
      { level: 2, name: "Belt", category: "accessories" },
      {
        level: 2,
        name: "Dress socks or hosiery",
        category: "clothing",
        amount: { fixed: 2 },
      },
      { level: 2, name: "Tie or bow tie", category: "accessories" },
      { level: 2, name: "Jewelry", category: "accessories" },
      { level: 3, name: "Cufflinks", category: "accessories" },
      { level: 3, name: "Pocket square", category: "accessories" },
      { level: 3, name: "Garment bag", category: "gear" },
      { level: 3, name: "Shoe shine kit", category: "other" },
      { level: 3, name: "Clutch or formal bag", category: "accessories" },
      { level: 3, name: "Spare dress shirt", category: "clothing" },
      { level: 3, name: "Wrinkle release spray", category: "other" },
    ],
  },
  {
    key: "work",
    label: "Work trip",
    rules: [
      {
        level: 1,
        name: "Dress shirts",
        category: "clothing",
        amount: { perDay: 1 },
      },
      {
        level: 1,
        name: "Dress pants",
        category: "clothing",
        amount: { everyDays: 2 },
      },
      { level: 1, name: "Dress shoes", category: "shoes" },
      { level: 1, name: "Laptop", category: "electronics" },
      { level: 1, name: "Laptop charger", category: "electronics" },
      { level: 2, name: "Ties", category: "accessories", amount: { fixed: 2 } },
      { level: 2, name: "Belt", category: "accessories" },
      { level: 2, name: "Blazer", category: "clothing" },
      {
        level: 2,
        name: "Dress socks",
        category: "clothing",
        amount: { perDay: 1 },
      },
      { level: 2, name: "Notebook", category: "other" },
      { level: 2, name: "Pens", category: "other", amount: { fixed: 2 } },
      { level: 2, name: "Business cards", category: "documents" },
      { level: 3, name: "Garment bag", category: "gear" },
      { level: 3, name: "Travel steamer", category: "electronics" },
      { level: 3, name: "Lint roller", category: "other" },
      { level: 3, name: "Cufflinks", category: "accessories" },
      { level: 3, name: "Portable monitor", category: "electronics" },
      { level: 3, name: "Extra charging cable", category: "electronics" },
    ],
  },
  {
    key: "abroad",
    label: "Abroad",
    rules: [
      { level: 1, name: "Passport", category: "documents" },
      { level: 1, name: "Travel adapter", category: "electronics" },
      { level: 2, name: "Local currency", category: "documents" },
      { level: 2, name: "Backup credit card", category: "documents" },
      { level: 2, name: "Copies of passport", category: "documents" },
      { level: 2, name: "Travel insurance documents", category: "documents" },
      { level: 2, name: "Visa documents", category: "documents" },
      { level: 3, name: "Vaccination records", category: "documents" },
      { level: 3, name: "Universal sink stopper", category: "gear" },
      { level: 3, name: "Money belt", category: "accessories" },
      { level: 3, name: "Voltage converter", category: "electronics" },
      { level: 3, name: "SIM card or eSIM", category: "electronics" },
      { level: 3, name: "Emergency contact card", category: "documents" },
    ],
  },
  {
    key: "gym",
    label: "Workouts",
    rules: [
      {
        level: 1,
        name: "Workout shirts",
        category: "clothing",
        amount: { perDay: 1 },
      },
      {
        level: 1,
        name: "Workout shorts",
        category: "clothing",
        amount: { everyDays: 2 },
      },
      { level: 1, name: "Running shoes", category: "shoes" },
      { level: 2, name: "Water bottle", category: "gear" },
      {
        level: 2,
        name: "Athletic socks",
        category: "clothing",
        amount: { perDay: 1 },
      },
      {
        level: 2,
        name: "Sweat towels",
        category: "toiletries",
        amount: { fixed: 2 },
      },
      { level: 2, name: "Headphones", category: "electronics" },
      { level: 3, name: "Resistance bands", category: "gear" },
      { level: 3, name: "Lifting gloves", category: "accessories" },
      { level: 3, name: "Shaker bottle", category: "gear" },
      { level: 3, name: "Gym bag", category: "gear" },
      { level: 3, name: "Jump rope", category: "gear" },
      { level: 3, name: "Foam roller", category: "gear" },
      { level: 3, name: "Post-workout sandals", category: "shoes" },
    ],
  },
  {
    key: "festival",
    label: "Festival",
    rules: [
      { level: 1, name: "Tickets or wristband", category: "documents" },
      { level: 1, name: "Sunscreen", category: "toiletries", shared: true },
      { level: 1, name: "Comfy shoes", category: "shoes" },
      { level: 2, name: "Earplugs", category: "other" },
      { level: 2, name: "Portable charger", category: "electronics" },
      { level: 2, name: "Bandana", category: "accessories" },
      { level: 2, name: "Cash", category: "documents" },
      { level: 2, name: "Water bottle", category: "gear" },
      { level: 2, name: "Hat", category: "accessories" },
      { level: 2, name: "Rain poncho", category: "clothing" },
      { level: 3, name: "Hydration pack", category: "gear" },
      { level: 3, name: "Glow sticks", category: "other" },
      {
        level: 3,
        name: "Hand sanitizer",
        category: "health",
        shared: true,
      },
      { level: 3, name: "Wet wipes", category: "toiletries", shared: true },
      { level: 3, name: "Foldable chair", category: "gear" },
      { level: 3, name: "Fanny pack", category: "accessories" },
    ],
  },
  {
    key: "camping",
    label: "Camping",
    rules: [
      { level: 1, name: "Tent", category: "gear", shared: true },
      { level: 1, name: "Sleeping bag", category: "gear" },
      { level: 1, name: "Sleeping pad", category: "gear" },
      { level: 1, name: "Headlamp", category: "gear" },
      { level: 2, name: "Camp stove", category: "gear", shared: true },
      { level: 2, name: "Cookware", category: "gear", shared: true },
      { level: 2, name: "Camp chair", category: "gear" },
      { level: 2, name: "Lighter or matches", category: "gear", shared: true },
      { level: 2, name: "Water filter", category: "gear", shared: true },
      { level: 2, name: "First aid kit", category: "health", shared: true },
      { level: 2, name: "Bug spray", category: "toiletries", shared: true },
      { level: 2, name: "Trash bags", category: "other", shared: true },
      { level: 3, name: "Lantern", category: "gear", shared: true },
      { level: 3, name: "Camp pillow", category: "gear" },
      { level: 3, name: "Multi-tool", category: "gear" },
      { level: 3, name: "Paracord", category: "gear", shared: true },
      { level: 3, name: "Dry bags", category: "gear", amount: { fixed: 2 } },
      { level: 3, name: "Camp towel", category: "toiletries" },
      { level: 3, name: "Cooler", category: "gear", shared: true },
      {
        level: 3,
        name: "Biodegradable soap",
        category: "toiletries",
        shared: true,
      },
      { level: 3, name: "Tarp", category: "gear", shared: true },
    ],
  },
  {
    key: "kids",
    label: "Kids along",
    rules: [
      { level: 1, name: "Diapers", category: "other", amount: { perDay: 5 } },
      { level: 1, name: "Wipes", category: "toiletries", shared: true },
      {
        level: 1,
        name: "Kid snacks",
        category: "gear",
        amount: { perDay: 3 },
        shared: true,
      },
      {
        level: 2,
        name: "Kid clothes",
        category: "clothing",
        amount: { perDay: 1 },
      },
      {
        level: 2,
        name: "Kid pajamas",
        category: "clothing",
        amount: { everyDays: 3 },
      },
      { level: 2, name: "Stuffed animal", category: "other" },
      { level: 2, name: "Kid toothbrush", category: "toiletries" },
      { level: 2, name: "Sippy cups", category: "other", amount: { fixed: 2 } },
      { level: 2, name: "Kid sunscreen", category: "toiletries", shared: true },
      { level: 2, name: "Kid hat", category: "accessories" },
      { level: 3, name: "Stroller", category: "gear", shared: true },
      { level: 3, name: "Car seat", category: "gear" },
      { level: 3, name: "Baby carrier", category: "gear" },
      { level: 3, name: "Changing pad", category: "other", shared: true },
      { level: 3, name: "Diaper rash cream", category: "health", shared: true },
      { level: 3, name: "Kid medicine", category: "health", shared: true },
      {
        level: 3,
        name: "Travel toys",
        category: "other",
        amount: { fixed: 3 },
        shared: true,
      },
      { level: 3, name: "Night light", category: "electronics", shared: true },
      {
        level: 3,
        name: "Extra pacifiers",
        category: "other",
        amount: { fixed: 3 },
      },
      { level: 3, name: "Bibs", category: "other", amount: { fixed: 3 } },
    ],
  },
];

/** The shape the packing page's starter sets use. */
export type StarterSet = {
  key: string;
  label: string;
  items: { name: string; category: PackingCategory; quantity?: number }[];
};

export type KitOptions = {
  trip: TripLength;
  /** How much of the kit to bring in. 2 unless asked: the musts and the usuals. */
  level?: KitLevel;
  /** False for a second person's list, so the group packs one sunscreen. */
  shared?: boolean;
};

export function findKit(key: string): Kit | undefined {
  return KITS.find((kit) => kit.key === key);
}

/** One kit as a starter set, with amounts worked out for this trip. */
export function starterFromKit(kit: Kit, options: KitOptions): StarterSet {
  const level = options.level ?? 2;
  const items: StarterSet["items"] = [];
  for (const rule of kit.rules) {
    if (rule.level > level) continue;
    if (rule.shared && options.shared === false) continue;
    const quantity = rule.amount ? amountFor(rule.amount, options.trip) : 1;
    items.push(
      quantity > 1
        ? { name: rule.name, category: rule.category, quantity }
        : { name: rule.name, category: rule.category },
    );
  }
  return { key: kit.key, label: kit.label, items };
}

/**
 * Several kits as one list. A thing two kits both name ("Sunglasses") comes
 * once, with the larger amount, so picking Beach and City never doubles up.
 */
export function itemsFromKits(
  keys: string[],
  options: KitOptions,
): StarterSet["items"] {
  const byName = new Map<string, StarterSet["items"][number]>();
  for (const key of keys) {
    const kit = findKit(key);
    if (!kit) continue;
    for (const item of starterFromKit(kit, options).items) {
      const id = item.name.trim().toLowerCase();
      const seen = byName.get(id);
      if (!seen) byName.set(id, item);
      else if ((item.quantity ?? 1) > (seen.quantity ?? 1))
        byName.set(id, { ...seen, quantity: item.quantity });
    }
  }
  return [...byName.values()];
}
