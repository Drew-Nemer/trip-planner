/** Makes what was said out loud read like what would have been typed. */
import { PLACE_TO_SLEEP } from "@/features/add-plan/shorten";

const HOURS =
  "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve".split("|");
const HOUR = `(\\d{1,2}|${HOURS.join("|")})`;
const AT = "(?:at|around|about|by|to|until|till|from|after|before)";

/** Not "five" and "ten": "at seven ten of us" is no ten past. */
const PAST = "fifteen|(?:twenty|thirty|forty|fifty)(?:[- ]five)?";
const TENS = ["twenty", "thirty", "forty", "fifty"];
/** ":45" for "forty-five", and nothing where no minutes were said. */
function minutesIn(past = ""): string {
  if (/^fifteen/i.test(past)) return ":15";
  const ten = TENS.findIndex((word) => past.toLowerCase().startsWith(word)) + 2;
  return ten < 2 ? "" : `:${ten}${/five$/i.test(past) ? 5 : 0}`;
}

const digits = (hour: string) => {
  const at = HOURS.indexOf(hour.toLowerCase());
  return at < 0 ? hour : String(at + 1);
};

const SAID_HOUR = new RegExp(
  `\\b(${AT}) (${HOURS.join("|")})(?: (${PAST}))?\\b(?! (?:hours?|minutes?|days?|nights?|people|of)\\b)`,
  "gi",
);

/** "Two hours" is "2 hours", as it would be typed. */
const LASTS = new RegExp(
  `\\b(${HOURS.join("|")})(?=(?: and a half)? (?:hours?|hrs?|nights?)\\b)`,
  "gi",
);

/** "At seven thirty" is "at 7:30", but "at Eleven Madison Park" is a name. */
export const hoursAsDigits = (text: string) =>
  text
    .replace(SAID_HOUR, (said, at: string, hour: string, past?: string) => {
      if (/^[A-Z]/.test(hour)) return said;
      return `${at} ${digits(hour)}${minutesIn(past)}`;
    })
    .replace(LASTS, (hour) => digits(hour));

/** "Make that eleven thirty" is a time. "Make that one black" is not. */
const MADE_HOUR = new RegExp(
  `\\b(make (?:it|that)) (${HOURS.join("|")})(?: (${PAST}))?(?=\\s*(?:$|[,.;!?]|(?:instead|and|please|[ap]\\.?m)\\b))`,
  "gi",
);
const madeHours = (text: string) =>
  text.replace(
    MADE_HOUR,
    (_, make: string, hour: string, past?: string) =>
      `${make} ${digits(hour)}${minutesIn(past)}`,
  );

/** "Around seven thirty" is "at 7:30", and "3ish" is "3". */
export function plainTimes(text: string): string {
  return (
    madeHours(hoursAsDigits(text))
      .replace(/[’‘]/g, "'")
      // "7 p.m. Then": the last dot also ends the sentence.
      .replace(/\b([ap])\.\s?m\.(?=\s+[A-Z]|\s*$)/g, "$1m.")
      .replace(/\b([ap])\.\s?m\b\.?/gi, "$1m")
      .replace(
        new RegExp(`\\bhalf past ${HOUR}\\b`, "gi"),
        (_, hour) => `${digits(hour)}:30`,
      )
      .replace(
        new RegExp(`\\bquarter past ${HOUR}\\b`, "gi"),
        (_, hour) => `${digits(hour)}:15`,
      )
      .replace(
        new RegExp(`\\bquarter (?:to|of) ${HOUR}\\b`, "gi"),
        (_, hour) => `${((Number(digits(hour)) + 10) % 12) + 1}:45`,
      )
      .replace(/\b(\d{1,2}(?::\d\d)?) o'?clock\b/gi, "$1")
      .replace(/\b(\d{1,2}(?::\d\d)?)(\s?[ap]m)?[- ]?ish\b/gi, "$1$2")
      .replace(
        /\b(?:at |from )?(?:around|about|like|roughly|maybe)(?: at)? (?=\d{1,2}(?::\d\d)?(?:\s?[ap]m)?(?:\s*$|[\s,.;]+(?!hours?|minutes?|mins?|people|days?|nights?|pairs?|of\b)))/gi,
        "at ",
      )
  );
}

/** What people say before they say something. */
const FILLERS =
  /^(?:(?:okay|ok|so|um+|uh+|hmm+|well|oh|hey|and|also|plus|but|please|yeah|yes|alright|all right|then|after that|finally|let's see|i think|i guess|basically|actually|now|(?:can|could|would) you)\b(?!['’])[\s,.:]*)+/i;

/** "So first we hike": it says where the day starts. "First run" is a name. */
const FIRST_OF_ALL =
  /^(?:(?:okay|ok|so|um+|uh+|well|and|alright|all right)[\s,]+)+first(?: of all| off| up)?[\s,]+(?!(?:class|night|run|tracks?|chair|course|aid|light)\b)/i;

export const withoutFillers = (text: string) =>
  text
    .trim()
    .replace(FIRST_OF_ALL, "")
    .replace(FILLERS, "")
    .replace(/[\s,]+(?:please|thanks|thank you|okay|ok)[\s.!]*$/i, "")
    .trim();

/** "After the spa we get smoothies", and not "after we eat" or "after 3". */
const BESIDE_FIRST =
  /^((?:(?:[Rr]ight|[Jj]ust|[Ss]traight|[Dd]irectly|[Ii]mmediately) )?(?:[Aa]fter|[Bb]efore) (?!(?:we|I|i|you|he|she|it|they|that|this|all|then|everyone|everybody)\b)[\p{L}'-]+(?: [\p{L}'-]+){0,4}?)(?:\s*,\s*(?:then )?| (?=(?:we|I|i|let's|we'll|I'll|i'll|get|grab|have|go|do|play|take|walk|head|meet|watch|see|visit|explore) ))(\S.*)$/u;
/** "Get smoothies after the spa": what it is comes first, then when. */
export const besideLast = (sentence: string) => {
  const [, beside, rest] = withoutFillers(sentence).match(BESIDE_FIRST) ?? [];
  if (!beside) return sentence;
  const [first, ...more] = rest.split(
    /(?=, |; | (?:and )?then | and (?:we|i)\b)/i,
  );
  return `${first} ${beside[0].toLowerCase()}${beside.slice(1)}${more.join("")}`;
};

const THEN = "(?:then|after that|afterwards?|later on)";
const STARTS_NEXT = new RegExp(`^(?:and )?${THEN}\\b`, "i");
const BEFORE_NEXT = new RegExp(
  `(?:^|[\\s,.;])${THEN}[\\s,]+(?:(?:we|i|we'll|i'll|let's|just|also|maybe|go|head|have|get)\\s+)*$`,
  "i",
);
/** Whether a part of what was told comes next: "then we walk around". */
export function isToldNext(part: string, text: string): boolean {
  if (STARTS_NEXT.test(part)) return true;
  const from = text.toLowerCase().indexOf(part.toLowerCase());
  return from > 0 && BEFORE_NEXT.test(text.slice(0, from));
}

const SAID_LAST =
  /,\s+(?:and\s+)?(?!(?:then|after|if|which|but|so|maybe)\b)([^,.;!?\n]{3,40}?)\s+(?:(?:right|straight) )?(?:after that|afterwards?)\b(?=\s*(?:[,.;!?\n]|$|(?:mon|tues|wednes|thurs|fri|satur|sun)day\b))[,.;!?]?/gi;
/** "Dinner at 7, live music after that" is two plans, and the second is next. */
export const inOrder = (text: string) =>
  text.replace(SAID_LAST, ". Then $1.").trim();

const TICKETS = new RegExp(
  `\\b(?:(?:bought|got|have|booked) )?(?:(?:us|me) )?(?:(?:a couple of|some|the|our|my|\\d{1,2}|${HOURS.join("|")}) )?tickets? (?:for|to) (?:(?:an?|the) )?(?=\\S)`,
  "i",
);
/** "Buy tickets for the show" is still to be done. */
const NO_TICKETS =
  /\b(?:buy(?:ing)?|get(?:ting)?|order|need|reserve|find|pick up|print|bring|pack|no|sell) (?:(?:the|our|my|some|any|us|me|\w+) )?tickets?\b/i;
export const hasTickets = (text: string) =>
  TICKETS.test(text) && !NO_TICKETS.test(text);
/** "Bought tickets for the show" is the show, and the show is booked. */
export const withoutTickets = (text: string) =>
  hasTickets(text) ? text.replace(TICKETS, "") : text;

/** What stands after a "by" that is one: "by the lake", "by bus", "by noon". */
const BY_IT =
  "(?!the\\b|my\\b|our\\b|\\d|noon|midnight|then|now|bus|train|car|taxi|cab|uber|foot|plane|boat|ferry|shuttle|bike|sled|myself|ourselves|itself|accident|chance|mistake|(?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|tonight|today|" +
  `(?:${HOURS.join("|")})\\b(?! \\p{Ll}+s\\b))`;
const MISHEARD_BUY = new RegExp(
  `(^|[.,;]\\s*|\\b(?:to|and|then|also|gotta|should|must|let's|we'll|i'll)\\s+)by\\s+${BY_IT}(?=\\p{Ll})`,
  "giu",
);
/** A phone hears "by some snacks" where somebody said that they buy them. */
export const heardRight = (text: string) =>
  text.replace(MISHEARD_BUY, (_, before: string) =>
    before ? `${before}buy ` : "Buy ",
  );

const SUBJECT =
  /^(?:(?:we|i|they)(?:'re|'ll|'ve|'m|'d| are| am| will| would| should| could| were| was)?(?=\s)(?:\s+(?:also|just|all|both|definitely))*|let's|there's|there is|it's)\s+/i;
/** "Can we have dinner at 8?" tells of a dinner at 8. */
const WISHED =
  /^(?:can|could|shall|should) (?:we|i)\s+(?:(?:maybe|also|just|please)\s+)*(\S.*?)\s*\?*$/i;
const MAYBE = /^(?:might|maybe|may|probably|possibly|perhaps)\s+/i;
/** "Go home" and "take off" are plans as they stand. */
const MEANING_TO =
  /^(?:going to|gonna|want(?:ing)? to|wanna|(?:like|love|need|have|got) to|planning (?:to|on)|hoping to|supposed to|trying to|thinking (?:of|about))\s+/i;
/**
 * "Have a massage" is a massage, but "go home" is what it says, and "go to the
 * cabin" is the way there and no second cabin.
 */
const DOING = new RegExp(
  `^(?!(?:going|go|heading|headed|head)(?: out)? to (?:(?:the|our|my) )?${PLACE_TO_SLEEP}\\b)`.concat(
    String.raw`(?:(?:going|go|heading|headed|head)(?: out)? (?:to|for|on)|having|have|getting|get|got|grabbing|grab|doing|do|taking|take|going|go|hitting|hit|eating|eat)\s+(?!(?:at|back|changed|down|dressed|going|home|in|off|out|ready|started|to|up)\b)`,
  ),
  "i",
);
const ARTICLE = /^(?:[Tt]he|[Aa]n?|[Oo]ur|[Mm]y|[Ss]ome)\s+(?=[a-z])/;
/** "Our hotel is the Marlowe" is the Marlowe. */
export const OUR_STAY_IS = new RegExp(
  `^(?:(?:our|my|the) )?${PLACE_TO_SLEEP} (?:is|will be)(?: called| at)? (?!(?:at|on|in|not|already|booked|reserved|confirmed)\\b|\\d)`,
  "i",
);
const SAYS_SO: [RegExp, string][] = [
  // "Saturday is the ski lesson", "check-in is at 4".
  [/^(?:is|are|will be|it's)\s+/i, ""],
  [/\s+(?:is|are|will be|starts|begins)(?=\s+(?:at|from)\s+\d)/i, ""],
  // "The dinner is at Joe Beef", "the show is on Saturday".
  [/\s+(?:is|are|will be)(?=\s+(?:at|on)\s)/i, ""],
  [/^(?:get|getting|gets|got) (?:there|here|in)\b/i, "arrive"],
  [/^(?:booked|reserved|(?:stay|staying|sleep|sleeping) (?:at|in))\s+/i, ""],
  [OUR_STAY_IS, ""],
];

/** A whole sentence about one plan: "the dinner on Sunday is at 7". */
const isSentence = (text: string) =>
  /\s(?:is|are|will be)\s+(?:at|on)\s/i.test(text) ||
  (FILLERS.test(text) && ARTICLE.test(withoutFillers(text)));

/** "Saturday at 3 kayaking". "At 5 Napkins" has a capital, and is a name. */
const HOUR_FIRST =
  /^((?:(?:on )?(?:[Mm]on|[Tt]ues|[Ww]ednes|[Tt]hurs|[Ff]ri|[Ss]atur|[Ss]un)day[\s,]+)?)(?:[Aa]t|[Aa]round|[Aa]bout) (\d{1,2}(?::\d\d)?(?:\s?[ap]\.?m\b\.?)?)[\s,]+(?=\p{Ll})(?!(?:am|pm|to|or|and|until|till|hours?|minutes?|people|of)\b)(.+)$/u;
/** The hour goes last, where it is looked for, unless there is another. */
const hourLast = (line: string) =>
  line.replace(HOUR_FIRST, (all, day, hour, rest) =>
    /\d/.test(rest) ? all : `${day}${rest} at ${hour}`,
  );

/** "Add dinner at 7". What it is added to is the plan. */
const TO_ADD = /^[Aa]dd (?=\p{Ll})(?:(?:a|an|the|our|my) (?=\S))?/u;

/**
 * "We're going to go skating Saturday" is "skating Saturday". Only what was
 * spoken is shortened: a line that names something, such as "Go Skate
 * Boston", stays as it was typed.
 */
export function asLine(text: string, isSpoken = false): string {
  return plainLine(hourLast(text.trim().replace(TO_ADD, "")), isSpoken);
}

function plainLine(text: string, isSpoken: boolean): string {
  const plainly = plainTimes(text).trim();
  const said = withoutFillers(plainly);
  const bare = said.replace(WISHED, "$1").replace(SUBJECT, "");
  // "Let's Eat" with a capital is what a place is called.
  const isTyped = bare === said || /^\p{Lu}/u.test(bare);
  if (isTyped && !isSpoken && !isSentence(plainly)) return hoursAsDigits(text);
  const sure = bare.replace(MAYBE, "");
  const plain = SAYS_SO.reduce(
    (words, [pattern, by]) => words.replace(pattern, by),
    sure.replace(MEANING_TO, ""),
  );
  const line = plain.replace(DOING, "").replace(ARTICLE, "").trim();
  if (!line) return said;
  return sure === bare ? line : `maybe ${line}`;
}
