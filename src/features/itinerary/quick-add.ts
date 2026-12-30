import type {
  ActivityCategory,
  ActivityStatus,
  TravelMode,
} from "@/lib/database.types";

export type QuickActivity = {
  title: string;
  category: ActivityCategory;
  status: ActivityStatus;
  start_time: string | null;
  end_time: string | null;
  /** How it is reached, when the line says: "Ski 9am by shuttle". */
  travel_mode: TravelMode | null;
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
      "tram",
      "trolley",
      "streetcar",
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
      "supper",
      "coffee",
      "cocoa",
      "hot chocolate",
      "tea",
      "cafe",
      "café",
      "restaurant",
      "drinks",
      "bar",
      "brewery",
      "bakery",
      "patisserie",
      "boulangerie",
      "bistro",
      "eat",
      "table at",
      "table for",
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
      "pub",
      "waffle",
      "pancake",
      "bagel",
      "pastry",
      "pastries",
      "donut",
      "sandwich",
      "soup",
      "fondue",
      "steak",
      "steakhouse",
      "grill",
      "barbecue",
      "barbeque",
      "smokehouse",
      "tapas",
      "dim sum",
      "dumpling",
      "noodles",
      "curry",
      "pho",
      "pasta",
      "pizzeria",
      "trattoria",
      "taqueria",
      "burrito",
      "nachos",
      "falafel",
      "seafood",
      "oyster",
      "lobster roll",
      "chowder",
      "fish and chips",
      "poutine",
      "crepe",
      "crêpe",
      "croissant",
      "cheesecake",
      "gelato",
      "frozen yogurt",
      "milkshake",
      "smoothie",
      "espresso",
      "deli",
      "food truck",
      "food hall",
      "food court",
      "happy hour",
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
      "checkin",
      "checkout",
      "checking in",
      "checking out",
      "motel",
      "hostel",
      "vrbo",
      "b&b",
      "stay at",
      "staying at",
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
      "getting ready",
      "shower",
      "wake up",
      "alarm",
      "sleep",
      "sleep in",
      "go to bed",
      "bedtime",
      "bed time",
      "free time",
      "chill",
      "downtime",
    ],
  ],
];

// A place to stay only when it is the subject of the line. "Field Guide
// Lodge" is a stay; "Ski at Stowe Mountain Resort" and "Sledding by the
// cabin" are things to do there.
const STAY_NAME = /(^|[^a-z])(lodge|cabin|resort|chalet)(s)?($|[^a-z])/i;
const SOMEWHERE =
  /\b(at|to|from|near|by|in|around|behind)\s+(the\s+|our\s+)?.*\b(lodge|cabin|resort|chalet)/i;
const DOING =
  /(^|[^a-z])(ski|skiing|snowboard|snowmobil|sled|skat|hik|horse|spa|massage|tour|swim|visit|shop|tubing|snowshoe|lift|day)/i;

const MATCHERS = KEYWORDS.map(
  ([category, words]) =>
    [
      category,
      new RegExp(`(^|[^a-z])(${words.join("|")})(s|es)?($|[^a-z])`, "i"),
    ] as const,
);

/** A bus tour or a train museum is something to do, and no way to get there. */
const ON_WHEELS =
  /\b(?:bus|boat|train|ferry|tram|trolley|streetcar|shuttle)\s+(?:tours?|cruise|museum|show|party)\b/i;

/** Pasta is eaten, and pasta making is something to do. */
const ABOUT_FOOD =
  /\b(?!(?:breakfast|brunch|lunch|dinner|supper)\b)\w+[ -](?:making|baking|class|lesson|workshop|museum|factory|festival)\b/i;
const NOT_WHAT_IT_SAYS: Partial<Record<ActivityCategory, RegExp>> = {
  travel: ON_WHEELS,
  food: ABOUT_FOOD,
};

export function guessActivityCategory(title: string): ActivityCategory {
  const matched = MATCHERS.find(
    ([category, pattern]) =>
      pattern.test(title) && !NOT_WHAT_IT_SAYS[category]?.test(title),
  )?.[0];
  if (matched) return matched;
  const stay =
    STAY_NAME.test(title) && !SOMEWHERE.test(title) && !DOING.test(title);
  return stay ? "lodging" : "activity";
}

const BY: Record<string, TravelMode> = {
  shuttle: "shuttle",
  train: "train",
  bus: "bus",
  taxi: "ride",
  cab: "ride",
  uber: "ride",
  lyft: "ride",
  car: "drive",
  plane: "plane",
  ferry: "ferry",
  foot: "walk",
};
const BY_WAY = new RegExp(
  `[\\s,(]*\\b(?:by|via|on)\\s+(?:the\\s+)?(${Object.keys(BY).join("|")})\\b\\)?`,
  "i",
);

/** Lifts "by shuttle" or "on foot" out of a line. */
function extractWay(text: string): { rest: string; mode: TravelMode | null } {
  const match = text.match(BY_WAY);
  if (!match) return { rest: text, mode: null };
  return {
    rest: text.replace(match[0], " "),
    mode: BY[match[1].toLowerCase()],
  };
}

/** One clock time as typed: "7", "7:30", "7pm", "19:30". */
const CLOCK = "(\\d{1,2})(?::([0-5]\\d))?(?:\\s*([ap])\\.?m\\.?(?![a-z]))?";
const LEAD = "(?:(?:\\b(?:at|by|from)\\b|@)\\s*)?";
const RANGE = new RegExp(
  `${LEAD}\\b${CLOCK}\\s*(?:-|–|—|\\bto\\b|\\buntil\\b|\\btill\\b)\\s*${CLOCK}`,
  "i",
);
const WITH_MERIDIEM = new RegExp(
  `${LEAD}\\b(1[0-2]|0?[1-9])(?::([0-5]\\d))?\\s*([ap])\\.?m\\.?(?![a-z])`,
  "i",
);
/** "630pm", the way it is typed in a hurry. */
const RUN_TOGETHER = new RegExp(
  `${LEAD}\\b(1[0-2]|0?[1-9])([0-5]\\d)\\s*([ap])\\.?m\\.?(?![a-z])`,
  "i",
);
/** "7 to 9" and "7-9" with nothing else to say they are hours. */
const BARE_RANGE =
  /(?:\b(?:at|from)\s*|@\s*)?\b(1[0-2]|[1-9])\s*(?:-|–|—|\bto\b|\buntil\b|\btill\b)\s*(1[0-2]|[1-9])(?=\s*(?:$|[,;?]))/i;
/** What has a number of its own: "Gate 7-9", "Route 9-3". */
const NUMBERED =
  /\b(route|rte|hwy|highway|gate|platform|track|pier|terminal|room|floor|seats?|exit|bus|flight|train|line|ages?|chapters?|trails?|runs?|lifts?|unit|apt)\s*#?\s*$/i;
const WITH_MINUTES = new RegExp(`${LEAD}\\b([01]?\\d|2[0-3]):([0-5]\\d)\\b`);
const NAMED = /(?:(?:\b(?:at|by)\b|@)\s*)?\b(noon|midday|midnight)\b/i;
const NAMED_END =
  /(?<=(?:-|–|—|\bto|\buntil|\btill)\s*)\b(?:noon|midday|midnight)\b|\b(?:noon|midday)\b(?=\s*(?:-|–|—|to\b|until\b|till\b)\s*\d)/gi;
/** A bare hour counts only after "at" or "by": "Spa at 4", "dinner at 7 with Sam". */
const BARE_HOUR =
  /(?:\b(?:at|by)\b|@)\s*(1[0-2]|[1-9])(?=\s*(?:$|[,;?])|\s+(?:with|for|at|in|near|after|before)\s+\S|\s+(?:and|but|then|so)\s+\p{L})/iu;
/**
 * A meal says enough for a bare hour that it can be at: "Dinner with Lee 7",
 * "brunch 11 with Sam". "Dinner for 7" and "Dinner 6 courses" are no times.
 */
const MEAL_HOURS: [string, string][] = [
  ["breakfast", "[6-9]|1[01]"],
  ["brunch", "9|1[0-2]|1"],
  ["lunch", "1[1-2]|[1-3]"],
  ["dinner|supper", "[5-9]|10"],
];
const MEAL_HOUR = MEAL_HOURS.flatMap(([meal, hours]) => [
  new RegExp(
    `\\b(?:${meal})\\s+(${hours})(?=\\s*(?:$|[,;?]|@|(?:at|with|w/|in|near)\\s))`,
    "i",
  ),
  new RegExp(`(?<=\\b(?:${meal})\\b.*\\s)(${hours})(?=\\s*(?:$|[,;?]))`, "i"),
]);
/** Before a number that counts people or places, not hours. */
const COUNTED =
  /\b(for|of|table|party|day|no|number|studio|bar|cafe|level|group|part|stage|zone|area|section|hall|building|stop|tickets?|passes)\s*$/i;
/** "Meet Lee at 7" is after the day's plans; "Meet the guide at 8" before. */
const MEETING =
  /\bmeet(?:ing)?\s+(?:up\s+)?(?:with\s+)?(?!(?:up|with|the|our|at|in|by|for|on|guide|group|driver|instructor)\b)[a-z]/i;
const EVENING =
  /dinner|supper|drinks|cocktail|nightcap|dessert|show|concert|movie|theat|ballet|opera|musical|symphony|comedy|tonight|evening|night|sunset|party|\b(?:pub|tavern|(?<!coffee |juice )bar|pizza|sushi|ramen|fondue|steak|eat(?:ing)? at|table (?:at|for)|karaoke|trivia|bingo|hot tub|fireworks|live music|jazz|bed|bedtime|sleep(?! in)|lights out)\b/i;
const EATING_OUT = /\b(?:eat(?:ing)? at|table (?:at|for))\b/i;
const MORNING = /\bmorning\b|breakfast|sunrise|\bwake up\b|\bget up\b/i;

const TRANSPORT = /flight|fly|train|amtrak|bus|ferry|shuttle|depart|airport/i;

/** What is nearly always for an hour, so that a bare number after it is one. */
const HAS_AN_HOUR =
  /\b(?:lesson|class|shuttle|train|bus|ferry|flight|tour|spa|massage|facial|concert|show|sleigh ride|pick ?up|drop ?off|check[- ]?(?:in|out))\b/i;
const LAST_NUMBER = /^(.*\S)\s+(?:1[0-2]|[1-9])\s*$/;

/**
 * Whether the number a line ends with is its hour: "Ski lesson 10", and
 * "Museum Sat 2" where the day is known already. "Gate 2" and "Table for 4"
 * are names.
 */
export function endsWithAnHour(line: string, hasDay: boolean): boolean {
  const before = line.match(LAST_NUMBER)?.[1];
  if (!before || NUMBERED.test(before) || COUNTED.test(before)) return false;
  // "at 7" is read as an hour already.
  if (/(?:\b(?:at|by|from|to)|@)$/i.test(before)) return false;
  return hasDay || HAS_AN_HOUR.test(before);
}

type Typed = { hour: string; minute?: string; meridiem?: string };

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Minutes since midnight, or null for a number that is not a time. */
function minutesOf(typed: Typed, afternoon: boolean | null): number | null {
  const hour = Number(typed.hour);
  const minute = Number(typed.minute ?? 0);
  if (afternoon === null) return hour < 24 ? hour * 60 + minute : null;
  if (hour < 1 || hour > 12) return null;
  return ((hour % 12) + (afternoon ? 12 : 0)) * 60 + minute;
}

/**
 * Reads a time typed without am or pm the way a person means it. "19:30"
 * and "07:30" are taken as written. Otherwise 1 to 6 is the afternoon,
 * because nobody plans lunch for 1 in the morning, and 7 to 11 is the evening
 * only when the plan sounds like one ("Dinner 7:30").
 */
function guess(typed: Typed, text: string): number | null {
  const hour = Number(typed.hour);
  if (typed.meridiem) {
    return minutesOf(typed, typed.meridiem.toLowerCase() === "p");
  }
  if (hour === 0 || hour >= 12 || typed.hour.startsWith("0")) {
    return minutesOf(typed, null);
  }
  if (MORNING.test(text)) return minutesOf(typed, false);
  // A 6:15 flight or train is as likely the morning one, so only 1 to 4
  // is moved to the afternoon for those.
  const afternoon = TRANSPORT.test(text)
    ? hour <= 4
    : hour <= (MEETING.test(text) ? 9 : 6);
  // Eating out at 11 is brunch, unless it is said to be dinner.
  const said = hour === 11 ? text.replace(EATING_OUT, "") : text;
  return minutesOf(typed, afternoon || EVENING.test(said));
}

const HALF_DAY = 12 * 60;
const format = (minutes: number) =>
  `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

type Found = { rest: string; time: string | null; end: string | null };
/** An evening that ends by this hour ends the next day, and is no mistake. */
const LATE = 17 * 60;
const SMALL_HOURS = 5 * 60;

/** "9am-3pm", "9-3pm", "9:30 to 11": the half that says am or pm leads. */
function extractRange(typed: string, said: string): Found | null {
  // "9pm to midnight" and "noon to 2" are ranges like any other.
  const text = /\d/.test(typed)
    ? typed.replace(NAMED_END, (word) =>
        /midnight/i.test(word) ? "12am" : "12pm",
      )
    : typed;
  const match = text.match(RANGE);
  if (!match) return null;
  const from: Typed = { hour: match[1], minute: match[2], meridiem: match[3] };
  const to: Typed = { hour: match[4], minute: match[5], meridiem: match[6] };
  // "Route 9-3" is not a time: one side must look like a clock, unless the
  // two hours end the line and nothing before them is numbered.
  if (!from.meridiem && !to.meridiem && !from.minute && !to.minute) {
    const bare = text.match(BARE_RANGE);
    if (!bare || NUMBERED.test(text.slice(0, bare.index))) return null;
  }
  const kept = text.replace(match[0], " ");
  const rest = `${kept} ${said}`;

  let start = guess(
    from.meridiem || !to.meridiem ? from : { ...from, meridiem: to.meridiem },
    rest,
  );
  let end = guess(
    to.meridiem || !from.meridiem ? to : { ...to, meridiem: from.meridiem },
    rest,
  );
  if (start === null || end === null) return null;
  // "9-3pm" starts in the morning; "9am-3" and "7:30-9:30" end after they start.
  if (!from.meridiem && to.meridiem && start >= end) start -= HALF_DAY;
  if (!to.meridiem && end <= start && end < HALF_DAY) end += HALF_DAY;
  if (start < 0) return null;
  const overnight = end <= start && start >= LATE && end <= SMALL_HOURS;
  return {
    rest: kept,
    time: format(start),
    end: end > start || overnight ? format(end) : null,
  };
}

/**
 * Finds a time such as "7pm", "7:30", "19:30", "noon", "at 4" or "9am-3pm"
 * and lifts it out of the text.
 */
function extractTime(text: string, said = ""): Found {
  const range = extractRange(text, said);
  if (range) return range;

  const named = text.match(NAMED);
  if (named) {
    return {
      rest: text.replace(named[0], " "),
      time: named[1].toLowerCase() === "midnight" ? "00:00" : "12:00",
      end: null,
    };
  }
  for (const pattern of [
    RUN_TOGETHER,
    WITH_MERIDIEM,
    WITH_MINUTES,
    BARE_HOUR,
  ]) {
    const match = text.match(pattern);
    if (!match) continue;
    const rest = text.replace(match[0], " ");
    const minutes = guess(
      { hour: match[1], minute: match[2], meridiem: match[3] },
      `${rest} ${said}`,
    );
    if (minutes !== null) {
      return { rest, time: format(minutes), end: null };
    }
  }
  for (const pattern of MEAL_HOUR) {
    const match = text.match(pattern);
    if (!match) continue;
    const from = (match.index ?? 0) + match[0].lastIndexOf(match[1]);
    const before = text.slice(0, from);
    if (NUMBERED.test(before) || COUNTED.test(before)) continue;
    const minutes = guess({ hour: match[1] }, text);
    if (minutes === null) continue;
    return {
      rest: `${before} ${text.slice(from + match[1].length)}`,
      time: format(minutes),
      end: null,
    };
  }
  return { rest: text, time: null, end: null };
}

/**
 * The time someone typed into a plan's name, for a form whose own time boxes
 * were left empty: "Museum 2pm" is the Museum at 14:00. Null when the name
 * holds no time, or nothing but a time. The words stay as they were typed.
 */
export function timeInName(
  name: string,
): { title: string; start_time: string; end_time: string | null } | null {
  const { rest, time, end } = extractTime(name);
  const title = rest
    .replace(/\s+/g, " ")
    .replace(/ (?=[,;])/g, "")
    .replace(/[\s,;:@-]+$/, "")
    .trim();
  if (!time || !title) return null;
  return { title, start_time: time, end_time: end };
}

/** "Pine Lodge maybe", as it is said out loud. */
const MAYBE_LAST = /(?<=\S)[\s,]+maybe[\s.!]*$/i;

/**
 * Turns one typed line into a plan. "Dinner at Hen of the Wood 7pm" becomes
 * a food plan at 19:00, "Skiing 9am-3pm" gets a start and an end, "sushi?"
 * or "maybe sushi" becomes a maybe, and "Ski 9am by shuttle" is reached by
 * shuttle. `said` is what is known of when it is, such as "morning", which
 * settles whether a bare 6 is the early one.
 */
export function parseQuickActivity(
  input: string,
  said?: string,
): QuickActivity | null {
  const { rest: timeless, time, end } = extractTime(input, said);
  const { rest, mode } = extractWay(timeless);
  const maybe =
    /^\s*maybe\b[\s:,-]*/i.test(rest) ||
    /\?\s*$/.test(rest) ||
    MAYBE_LAST.test(rest);
  const title = rest
    .replace(/^\s*maybe\b[\s:,-]*/i, "")
    .replace(/\?\s*$/, "")
    .replace(MAYBE_LAST, "")
    .replace(/\s+/g, " ")
    .replace(/ (?=[,;])/g, "")
    .replace(/[\s,;:@-]+$/, "")
    .trim()
    .slice(0, 120);
  if (!title) return null;
  return {
    title: title[0].toUpperCase() + title.slice(1),
    category: guessActivityCategory(title),
    status: maybe ? "idea" : "planned",
    start_time: time,
    end_time: end,
    travel_mode: mode,
  };
}
