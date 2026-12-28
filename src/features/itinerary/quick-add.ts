import type { ActivityCategory, ActivityStatus } from "@/lib/database.types";

export type QuickActivity = {
  title: string;
  category: ActivityCategory;
  status: ActivityStatus;
  start_time: string | null;
};

// Checked in order, so "dinner at the hotel" is food and "drive to the inn"
// is travel. Anything unmatched is an activity.
const KEYWORDS: [ActivityCategory, string[]][] = [
  [
    "travel",
    [
      "flight",
      "fly",
      "train",
      "amtrak",
      "bus",
      "drive",
      "driving",
      "ferry",
      "uber",
      "lyft",
      "taxi",
      "airport",
      "depart",
      "arrive",
      "shuttle",
      "rental car",
      "road trip",
      "leave home",
      "head home",
      "gas",
    ],
  ],
  [
    "food",
    [
      "dinner",
      "lunch",
      "breakfast",
      "brunch",
      "coffee",
      "cafe",
      "café",
      "restaurant",
      "drinks",
      "bar",
      "brewery",
      "bakery",
      "eat",
      "tasting",
      "pizza",
      "dessert",
      "snack",
      "groceries",
      "sushi",
      "ramen",
      "tacos",
      "burger",
      "bbq",
      "wine",
      "cocktail",
      "ice cream",
      "diner",
    ],
  ],
  [
    "lodging",
    [
      "hotel",
      "airbnb",
      "inn",
      "check in",
      "check-in",
      "check out",
      "check-out",
      "lodge",
      "cabin",
      "resort",
      "motel",
      "hostel",
      "vrbo",
      "b&b",
    ],
  ],
  [
    "photo",
    [
      "photo",
      "photos",
      "photoshoot",
      "photo shoot",
      "pics",
      "pictures",
      "shoot",
      "selfie",
      "golden hour",
    ],
  ],
  [
    "downtime",
    [
      "rest",
      "nap",
      "relax",
      "pack",
      "unpack",
      "get ready",
      "sleep in",
      "free time",
      "chill",
      "downtime",
    ],
  ],
];

const MATCHERS = KEYWORDS.map(
  ([category, words]) =>
    [
      category,
      new RegExp(`(^|[^a-z])(${words.join("|")})(s|es)?($|[^a-z])`, "i"),
    ] as const,
);

export function guessActivityCategory(title: string): ActivityCategory {
  return MATCHERS.find(([, pattern]) => pattern.test(title))?.[0] ?? "activity";
}

const TWELVE_HOUR =
  /(?:\b(?:at|@)\s*)?\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap])\.?m\.?(?![a-z])/i;
const TWENTY_FOUR_HOUR = /(?:\b(?:at|@)\s*)?\b([01]?\d|2[0-3]):([0-5]\d)\b/;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Finds a time such as "7pm", "7:30 PM" or "19:30" and lifts it out of the text. */
function extractTime(text: string): { rest: string; time: string | null } {
  const twelve = text.match(TWELVE_HOUR);
  if (twelve) {
    const afternoon = twelve[3].toLowerCase() === "p";
    const hour = (Number(twelve[1]) % 12) + (afternoon ? 12 : 0);
    return {
      rest: text.replace(twelve[0], " "),
      time: `${pad(hour)}:${twelve[2] ?? "00"}`,
    };
  }
  const twentyFour = text.match(TWENTY_FOUR_HOUR);
  if (twentyFour) {
    return {
      rest: text.replace(twentyFour[0], " "),
      time: `${pad(Number(twentyFour[1]))}:${twentyFour[2]}`,
    };
  }
  return { rest: text, time: null };
}

/**
 * Turns one typed line into a plan. "Dinner at Hen of the Wood 7pm" becomes
 * a food plan at 19:00, and "sushi?" or "maybe sushi" becomes a maybe.
 */
export function parseQuickActivity(input: string): QuickActivity | null {
  const { rest, time } = extractTime(input);
  const maybe = /^\s*maybe\b[\s:,-]*/i.test(rest) || /\?\s*$/.test(rest);
  const title = rest
    .replace(/^\s*maybe\b[\s:,-]*/i, "")
    .replace(/\?\s*$/, "")
    .replace(/\s+/g, " ")
    .replace(/[\s,;:@-]+$/, "")
    .trim()
    .slice(0, 120);
  if (!title) return null;
  return {
    title: title[0].toUpperCase() + title.slice(1),
    category: guessActivityCategory(title),
    status: maybe ? "idea" : "planned",
    start_time: time,
  };
}
