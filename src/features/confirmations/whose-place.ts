import { type Around, findDates, findTimes } from "./dates";
import { DAY_OR_MONTH, findAddress, NOT_A_NAME, titled } from "./details";

/**
 * Whose place a booking is at: the restaurant, the spa, the hall. An email
 * says so in a sentence, on the letterhead, over the address or at the very
 * end, and hardly ever in all of these. So every spot that names one counts
 * for it, by how sure that spot is, and the name with the most wins. Null
 * when none does: a name is never guessed.
 */

/** "see you" as "[sS][eE][eE] [yY][oO][uU]": only the name needs a capital. */
const anyCase = (words: string) =>
  words.replace(
    /(?<!\\|\\p\{L)[a-z]/g,
    (one) => `[${one}${one.toUpperCase()}]`,
  );

/** "1799 Copper Kettle" and "St. Example's" are names as well. */
const NAME =
  "((?:\\d{2,} +)?\\p{Lu}(?:[^\\n.,!?:;|(]|(?<=\\b(?:St|Mt|Dr|Mr|Mrs))\\.){1,60}?)";
/** What comes after a name in a sentence: "on Saturday", "at 7", "for 2". */
const END = `(?=\\s+${anyCase(
  "(?:is|has|have|was|are|we|this|tonight|tomorrow|today|confirming|confirms)\\b",
)}|\\s+${anyCase(
  `(?:on|at|for|from) (?:\\d|(?:a|the \\d\\w*|your?|${DAY_OR_MONTH})\\b)`,
)}|\\s+in\\s+\\p{Lu}|\\s+[-•·]|\\s*[.,!?:;|(\\n]|\\s*$)`;

/** The name that follows these words in a sentence. */
export const nameAfter = (before: string) =>
  new RegExp(`\\b${anyCase(before)}\\s+(?:the\\s+)?${NAME}${END}`, "gmu");

/** "on Saturday" between a table and its place, but not another place. */
const BETWEEN =
  "(?: (?:(?! (?:at|to|with|from) (?:the )?\\p{Lu})[^\\n.!]){0,45}?)??";

const SAID = [
  `(?:reservations?|table|bookings?|appointments?|breakfast|brunch|lunch|dinner|meal|session|class|lesson|treatment|massage|facial|tickets?|booked|signed up|registered|scheduled)${BETWEEN} at`,
  "(?:reservations?|bookings?)(?: confirm(?:ation|ed))? with",
  "(?:people|persons|guests|adults|diners|party of \\d{1,2}) at",
  "thank(?:s| you)(?: so much| again)? for (?:choosing|visiting|(?:booking|reserving|dining|scheduling)(?:(?: \\w+){0,4}? (?:with|at))?|your \\w+ (?:at|with|from))",
  `(?:see|seeing|welcome|welcoming|host|hosting|serve|serving|greet|greeting) you${BETWEEN} (?:at|to)`,
  "you(?:'re| are) (?:booked|going|confirmed|all set) (?:at|to|with)",
  "(?:welcome|visit|invited you) (?:to|at)",
  "(?:team|staff|crew|everyone|friends|family|all of us)(?: here)? (?:at|of|from)",
  "(?:hosted|held|taking place|takes place|served) at",
  "(?:accepted|operated) by",
  "(?:reminder|message|news|greetings|purchase) from",
  "(?:on behalf of|this is)",
].map(nameAfter);

/** Only for a table: "your reservation for" a tour is not for a place. */
const SAID_OF_TABLES = [
  "(?:reservations?|table|bookings?)(?: confirm(?:ation|ed))? for",
  "you(?:'re| are) (?:booked|going|confirmed|all set)(?: for)?",
].map(nameAfter);

/** "Your appointment with Example Spa", and not the one "with Robin". */
const SAID_WITH = new RegExp(
  `\\b${anyCase("(?:appointment|session|booked|scheduled|confirmed) with")}\\s+(?:the\\s+)?${NAME}(?:(?= at )|${END})`,
  "gmu",
);

/** "Example Spa is looking forward to your visit". */
const LOOKS_FORWARD =
  /^(\p{Lu}[^\n.,!?:;|]{1,60}?)\s+(?:(?:is|are) (?:looking forward|expecting you)|looks forward|can't wait)/gmu;

/** "Restaurant: Example", or with the name on the line below. */
const LABELLED =
  /^(?:restaurant|venue|spa|salon|studio|business|merchant|school|where|location|place|operated by|hosted at)(?: name)?(?:\s*:\s*|\s*\n|(?<=by|at) )([^\n]+)$/gim;

/** "© 2026 Example. All rights reserved." */
const SMALL_PRINT =
  /(?:©|\(c\)|\bcopyright\b)[\s©]*(?:\d{4}(?:\s*-\s*\d{4})?)?,?\s*(\p{Lu}[^\n.,|]{1,60}?)(?=\s*(?:[.,|\n]|all rights|$))/gimu;

const CLOSING =
  /^(?:(?:kind|best|warm|warmest|many)?\s*(?:regards|wishes|thanks)|sincerely|cheers|warmly|thank you|see you (?:soon|then|there)|yours(?: truly)?|love)\s*[,.!]?$/i;

// ── What is no name ───────────────────────────────────────────────────────

/** Who takes bookings for others, and whose place it never is. */
const SELLER =
  /^(?:(?:opentable|resy|sevenrooms|fareharbor|mindbody|ticketmaster|eventbrite)\b.*|open ?table|(?:explore ?)?tock|seven ?rooms|toast(?: ?tab| tables)?|yelp.*|google.*|the ?fork|quandoo|zenchef|eat app|wisely|chope|fare ?harbor|peek(?: pro)?|mind ?body|vagaro|booker|zenoti|booksy|fresha|square(?: appointments)?|acuity.*|calendly|schedulicity|eventbrite|ticketmaster|live nation|axs|see ?tickets|stub ?hub|seat ?geek|vivid ?seats|dice|viator|get ?your ?guide|klook|headout|groupon|tripadvisor|airbnb.*|expedia.*|booking\.com|xola|checkfront|rezdy|bookeo|gmail|outlook|no-?reply)$/i;

/** A heading, a button or a part of the house. */
const HEADING =
  /^(?:on|at|in|by|for|with|from|to|dates?|days?|time|when|where|who|what|guests?|party|people|status|details?|venue|location|address|phone|email|website|name|notes?|need to know|good to know|please note|important|policy|policies|about|menu|occasion|(?:special )?requests?|good news|great news|next steps|what'?s next|share|help|faqs?|questions|unsubscribe|privacy.*|terms.*|(?:(?:main|private|standard|indoor|outdoor|the) )*(?:dining(?: room)?|patio|bar|terrace|lounge|counter|garden|indoors?|outdoors?|inside|outside|seating|standard|booth|high ?top|regular|general admission)(?: (?:room|seating|area|table))?)$/i;

/** "Meet at the Welcome Center": what to do is no name. */
const TO_DO =
  /^(?:meet|bring|arrive|wear|check|pick|show|scan|view|get|add|call|reply|enjoy|join|visit|see|find|read|manage|book|pay|print|download|open|click|tap|if|need|when|before|after|as|it|this|no|not|all|any|sent|powered)\b/i;

/** Words that a line about a booking has, and a name of a place has not. */
const ABOUT_IT =
  /[:@|!?]|\b(?:menu|directions|calendar|modify|manage|cancel\w*|change|contact|reservations?|confirmed|confirmation|booked|bookings?|appointments?|orders?|receipt|party of|tables? (?:for|of|is|at|are)|your|you|you're|thanks?|hello|hi|dear|we|our|us|please|see you|all set|subject|number|total|adults?|(?:\d+|more|up to) (?:guests?|people|persons|diners))\b/i;

/** "Osteria Example": each longer word has a capital, unlike a sentence. */
const isWrittenAsName = (line: string) =>
  /^(?:\d{2,} +)?\p{Lu}/u.test(line) &&
  line.split(/[\s/]+/).every((word) => !/^\p{Ll}[\p{L}'-]{4,}$/u.test(word));

/** What a name looks like, wherever it stands. */
export function asName(line: string, around: Around): string | null {
  const name = line
    .trim()
    .replace(/^[^\p{L}\p{N}]+|[\s,;•·*-]+$/gu, "")
    .replace(/(?<!\b(?:St|Mt|Co|Inc|Ltd))\.$/, "")
    .replace(/^the\s+/, "");
  const isOne =
    name.length >= 2 &&
    name.length <= 60 &&
    isWrittenAsName(name) &&
    !ABOUT_IT.test(name) &&
    !HEADING.test(name) &&
    !TO_DO.test(name) &&
    !CLOSING.test(name) &&
    !SELLER.test(name) &&
    !NOT_A_NAME.test(name.replace(/^\d+\s+/, "")) &&
    // A booking's own code.
    !/\b(?=\w*\d)(?=\d*[A-Z])[A-Z\d]{5,}\b/.test(name) &&
    // "Smokehouse 802" is called so, "Room 214" is where to go.
    !/\d{4}|\d{3}\D|\b(?:room|suite|unit|gate|floor|bus|train) \d/i.test(
      name.replace(/^\d+\s+/, ""),
    ) &&
    findAddress(name) === null &&
    findTimes(name).length === 0 &&
    findDates(name, around).length === 0;
  if (!isOne) return null;
  // "OSTERIA EXAMPLE" is how a letterhead is set, "BLT" how it is called.
  return name.length > 5 ? titled(name) : name;
}

const keyOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/^the\s+/, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");

// ── Where names stand ─────────────────────────────────────────────────────

type Spot = { name: string | undefined; counts: number };

/** On the line of a street address before it, or on the line over it. */
function byAddress(lines: string[]): Spot[] {
  return lines.flatMap((line, at) => {
    const address = findAddress(line);
    if (!address) return [];
    const start = line.indexOf(address.split(",")[0]);
    const before = line
      .slice(0, Math.max(start, 0))
      .replace(/^[^:]*:\s*/, "")
      .trim();
    if (/[\p{L}\p{N}]/u.test(before)) {
      // "Example Spa, 18 Maple Street" or with a bar or a dash between them.
      const isApart = /[,|•·(-]$/.test(before);
      return isApart ? [{ name: before.replace(/[|(]+$/, ""), counts: 4 }] : [];
    }
    // A phone number can stand between the two.
    const over = lines
      .slice(Math.max(at - 3, 0), at)
      .findLast((one) => !/^[^\p{L}]+$/u.test(one));
    return [{ name: over, counts: 3 }];
  });
}

/** "Robin Miller", which is also how "Osteria Example" is written. */
const LIKE_A_PERSON =
  /^\p{Lu}[\p{Ll}'-]+(?: \p{Lu}\.)?(?: \p{Lu}[\p{L}'-]+)?$/u;

/** Under "Kind regards," stand a person, what they do, and the place. */
const bySignature = (lines: string[]): Spot[] =>
  lines.flatMap((line, at) =>
    CLOSING.test(line)
      ? lines
          .slice(at + 1, at + 4)
          .flatMap((one) => one.split(/,\s*|\s\|\s/))
          .filter((one) => !LIKE_A_PERSON.test(one))
          .reverse()
          .map((name) => ({ name, counts: 1 }))
      : [],
  );

const untilClosing = (lines: string[]) => {
  const at = lines.findIndex((line) => CLOSING.test(line));
  return at < 0 ? lines : lines.slice(0, at);
};

/** Beside the date, where a restaurant's name often has a line of its own. */
const byDate = (lines: string[], dateLine: number, around: Around): Spot[] => [
  {
    name: lines
      .slice(Math.max(dateLine - 4, 0), dateLine)
      .findLast((line) => asName(line, around)),
    counts: 2,
  },
  {
    name: untilClosing(lines.slice(dateLine + 1, dateLine + 4)).find((line) =>
      asName(line, around),
    ),
    counts: 1,
  },
];

export function whosePlace(
  text: string,
  around: Around,
  /** For a table. By the date of a massage stands the massage. */
  isTable = false,
): string | null {
  const lines = text.split("\n");
  const subject = lines.findIndex((line) => /^subject:/i.test(line));
  // An email starts with who sent it. A paste may start with a letterhead.
  // "Example Thai: Your table is confirmed" says it before the colon.
  const top: Spot[] = [
    ...lines
      .slice(0, Math.max(subject, 0))
      .map((name) => ({ name, counts: 3 })),
    ...lines[Math.max(subject, 0)]
      .replace(/^subject:\s*/i, "")
      .split(/:\s|\s[|-]\s/)
      .map((name) => ({ name, counts: 2 })),
  ];
  const date = findDates(text, around)[0];
  const dateLine = date
    ? text.slice(0, date.index).split("\n").length - 1
    : lines.length;
  const spots: Spot[] = [
    ...[...SAID, LOOKS_FORWARD, ...(isTable ? SAID_OF_TABLES : [])].flatMap(
      (pattern) =>
        [...text.matchAll(pattern)].map(([, name]) => ({ name, counts: 4 })),
    ),
    ...[...text.matchAll(SAID_WITH)]
      .filter(([, name]) => name.includes(" "))
      .map(([, name]) => ({ name, counts: 4 })),
    ...[...text.matchAll(LABELLED)].map(([, name]) => ({
      name: name.split(/,|\s-\s/)[0],
      counts: 5,
    })),
    ...byAddress(lines),
    ...top,
    ...(isTable ? byDate(lines, dateLine, around) : []),
    ...bySignature(lines),
    ...[...text.matchAll(SMALL_PRINT)].map(([, name]) => ({
      name,
      counts: 2,
    })),
  ];

  // Who it is for: "Hi Maya", "Name: Maya Example".
  const guests = [
    ...text.matchAll(
      /^(?:hi|hello|dear|hey|name|guest name|booked by|reserved by)\b[\s:,]*(\p{Lu}[\p{L}'-]+)/gimu,
    ),
  ].map(([, name]) => name.toLowerCase());
  const votes = new Map<string, { name: string; counts: number }>();
  for (const spot of spots) {
    const name = spot.name ? asName(spot.name, around) : null;
    if (!name || guests.includes(name.split(" ")[0].toLowerCase())) continue;
    const key = keyOf(name);
    const known = votes.get(key);
    votes.set(key, {
      name: known?.name ?? name,
      counts: (known?.counts ?? 0) + spot.counts,
    });
  }
  let best: { name: string; counts: number } | null = null;
  for (const one of votes.values()) {
    if (one.counts > (best?.counts ?? 0)) best = one;
  }
  return best?.name ?? null;
}
