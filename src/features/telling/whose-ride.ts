/**
 * Whose arrival it is. "We land at 3" is a journey of theirs. "She lands at 3"
 * isn't, and a train that is only why the snacks are packed is no plan. Where
 * that isn't plain, nothing is made of it, and their words are shown.
 */
import type { arrivalIn } from "./gets-in";
import { partsOf, tellingWords } from "./left-out";

const RIDE =
  "(?:coach|bus|train|shuttle|ferry|boat|flight|plane|tram|taxi|cab)";
const WILL =
  "(?:\\s+(?:all|both|finally|then|should|will|would|probably|are|is|am|(?:supposed|going|due) to|be))*\\s*$";
/** "Flight 212", "the coach home", "the train to Lakeport". */
const TO = "(?:\\s+(?:home|back|\\d+|(?:to|from)\\s+\\w+(?:\\s+\\w+)?))?";
const NOT_OF_OTHERS = "(?!(?:her|his|their|your|the|\\w*s)\\s)";

const WE = new RegExp(`\\b(?:we|i)(?:'(?:ll|re|m|d))?${WILL}`, "i");
const OUR_RIDE = new RegExp(
  `\\b(?:our|my)\\s+(?:${NOT_OF_OTHERS}\\w+\\s+)?${RIDE}${TO}${WILL}`,
  "i",
);
const THE_RIDE = new RegExp(
  `(?:\\bthe\\s+|^|\\s)(?:${NOT_OF_OTHERS}\\w+\\s+)?${RIDE}${TO}${WILL}`,
  "i",
);
/** "And on Friday", "then at 1:05 PM it": nobody is named. */
const NOBODY =
  /^(?:(?:and|then|so|but|also|plus|it|should|will|on|at|by|around|about|today|tomorrow|\w+day|\d{1,2}(?::\d\d)?|[ap]\.?m\.?)[\s,]*)*$/i;
/** "Lands at 11:30", where "land at 11:30" can only be of themselves. */
const BY_ANOTHER = /^\w+s\b/i;

/** Said of somebody else, or only to say why or in which case. */
const DEPENDS =
  /\b(?:if|because|'?cause|since|unless|whether|in case|so that|she|he|they|you|her|his|their|your|who|that|which)\b/i;
const OTHERS = new RegExp(
  `\\b(?:she|he|they|her|his|their|him|them)\\b|(?!\\w+day's)\\b\\w+'s\\s+(?:\\w+\\s+)?${RIDE}|` +
    "\\b(?:pick|meet|fetch|get)\\w*\\s.*\\b(?:airport|station|terminal)\\b|" +
    "\\b(?:airport|station) (?:run|pick-?up)\\b|" +
    "\\b(?:comes|coming|visits|visiting|joins|joining)\\b|" +
    // "Pick my sister up", "go get Mom", "wait for the kids".
    "\\b(?:pick|get|fetch|meet|grab|wait)(?:ting|ing)? (?:(?:up|for) )?(?:(?:my|our|the) )?(?:\\w+ )?" +
    "(?:moms?|mum|mother|dads?|father|parents|sisters?|brothers?|aunt|uncle|grand\\w+|nieces?|nephews?|cousins?|friends?|husband|wife|partner|boyfriend|girlfriend|kids?|sons?|daughters?|family|in-laws|guests?)\\b",
  "i",
);
/** "Pick up June", as a phone writes a name. */
const FETCHES =
  /\b(?:[Pp]ick(?:ing)? (?:up (?:(?:my|our) )?[A-Z]|[A-Z]\w+ up\b)|(?:[Gg]o get|[Ff]etch|[Mm]eet(?:ing)?|[Ww]ait(?:ing)? for) [A-Z])/;

const isOnlyTalk = (words: string) =>
  !tellingWords(words).length && !DEPENDS.test(words);

const THEIR_RIDES = new RegExp(
  `\\b(?:the|our|my)\\s+(?:\\w+\\s+)?${RIDE}\\b`,
  "gi",
);

type Arrival = NonNullable<ReturnType<typeof arrivalIn>>;

/** A phone writes "June’s" where these rules have "June's". */
const straight = (words: string) => words.replace(/[’‘]/g, "'");

/** The sentence that something was said in, and what of it came before. */
export function around(said: string, text: string) {
  const part = straight(said).toLowerCase();
  const all = straight(text);
  const sentence =
    all
      .split(/[.!?;\n]+(?=\s|$)/)
      .find((one) => one.toLowerCase().includes(part)) ?? all;
  const at = sentence.toLowerCase().indexOf(part);
  return { sentence, earlier: at < 0 ? "" : sentence.slice(0, at) };
}

/** Who gets in there. "Take the taxi, then we land" is of who is named last. */
const subjectOf = ({ before }: Arrival) => partsOf(before).at(-1) ?? "";

/**
 * "Our coach leaves at 2 and gets in at 5:10" names it once: the ride that was
 * told before it, or nothing where another one could be meant.
 */
export function rideBefore(told: Arrival, said: string, text: string): string {
  if (!NOBODY.test(subjectOf(told)) || !BY_ANOTHER.test(told.verb)) return "";
  const { earlier } = around(said, text);
  return earlier.match(THEIR_RIDES)?.at(-1) ?? "";
}

/** Whether "we", "our flight" or "the coach" is what gets in there. */
export function isTheirRide(
  told: Arrival,
  /** The words that say so. */
  said: string,
  /** All that was told. */
  text: string,
): boolean {
  const subject = subjectOf(told);
  const [isWe, isOurs, isThe] = [WE, OUR_RIDE, THE_RIDE].map((theirs) => {
    const at = subject.search(theirs);
    return at >= 0 && isOnlyTalk(subject.slice(0, at));
  });
  if (isWe || isOurs) return true;
  const { sentence } = around(said, text);
  if (OTHERS.test(sentence) || FETCHES.test(sentence)) return false;
  if (isThe) return true;
  if (!NOBODY.test(subject)) return false;
  return !BY_ANOTHER.test(told.verb) || rideBefore(told, said, text) !== "";
}
