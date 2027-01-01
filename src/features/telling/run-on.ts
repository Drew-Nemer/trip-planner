/**
 * Parts what was said in one breath. A phone's dictation writes no commas:
 * "breakfast at 9 ski at 10 lunch at noon" are three plans, and "Friday drive
 * up Saturday ski" is told of two days.
 *
 * What makes a plan of its own: a way to get somewhere, an hour of its own, or
 * another day. "Wake up, get ready, get breakfast" is one, with its steps.
 */
import { isHalfSaid, isStep } from "@/features/add-plan/shorten";

const MEAL = "(?:breakfast|brunch|lunch|dinner|supper)";
const DRINK = "(?:coffee|drinks|cocktails|dessert|hot chocolate|ice cream)";
const DAY = "(?:mon|tues|wednes|thurs|fri|satur|sun)day";
const CLOCK =
  "(?:noon|midnight|\\d{1,2}(?::\\d\\d)?(?:\\s?[apAP]\\.?[mM]\\b\\.?)?)(?![\\d:])";
const WAY =
  "(?:shuttle|bus|train|ferry|coach|gondola|lift|taxi|cab|uber|flight)";
const PHOTOS = "(?:[\\w']+ ){0,3}(?:photos?|pictures?|pics?|selfies?)\\b";
const NAME = `(?!${DAY}|January|New Year)\\p{Lu}`;

/** What starts the next thing, when it stands after a whole one. */
const STARTS = [
  `(?:take|catch|ride) (?:the |a |an |our )?(?:\\w+ )?${WAY}\\b`,
  `tak(?:e|ing) ${PHOTOS}`,
  "(?:get|go|head|return|come|drive|walk|heading|going|driving) (?:back|home|over to|to the|to our|to my|out to)\\b",
  `(?:get|return|drive|head) to ${NAME}`,
  "return to\\b|drive (?:up|down|to)\\b|make (?:my |our )?way\\b",
  "go (?:[\\w-]+ )?\\w+ing\\b",
  `(?:have|get|eat|grab|stop for) (?:[\\w']+ ){0,2}(?:${MEAL}|${DRINK})\\b`,
  "stop (?:at|by|in)\\b",
  `(?:pick up|drop off) (?:the|my|our|some|a|ski|skis|rentals?|groceries|tickets?|food|${NAME})`,
  `meet (?:up )?(?:with |the |my |our |${NAME})`,
  "get(?:ting)? (?:ready|dressed)\\b|prepare for\\b|wake up\\b",
  "check(?:ing)? (?:in|out|into)\\b",
  "(?:visit|explore) (?!hours\\b)|(?:see|watch) (?:the|a|an|some)\\b|eat at\\b",
  "go to (?:bed|sleep)\\b|pack (?:up|my|our|the|everything)\\b",
].join("|");
const WE =
  "(?:(?:we|I|i)(?:'ll|'re| will| are| can| should|'m)?(?: going to| gonna)? )?";
const NEXT = new RegExp(`\\s+(?=${WE}(?:${STARTS}))`, "gu");
/** After one of these the words go on, and nothing new starts. */
const GOES_ON = new Set(
  `to and or not then before after when where while if so because that which who
  the a an my our your his her their some at in on of for from with by near into
  we i i'll we'll i'd we'd let's will would can could should might must may gotta
  gonna wanna don't maybe just also please probably they you she he it until till
  go going rest coffee gas bathroom photo pit quick bus shuttle train first last next one`.split(
    /\s+/,
  ),
);

/** What can only start something new once an hour was said. */
const DO =
  "(?:do|play|see|watch|try|shop|walk|hike|swim|soak|build|buy|order|cook|make|hang out|listen to|pack|visit|explore|eat|grab|get|have|go|head|bed(?:time)?|sleep)\\b(?! (?:sharp|ish)\\b)";
const DOES = `${DO}|(?:(?:a|an|the|some)\\s+)?(?:${MEAL}|${DRINK}|spa|massage|ski|hike|tour|show|shopping|nap|concert|movie|fireworks|yoga|(?!morning|evening|during|starting|leaving|arriving|ending|landing|including|according|returning)\\w{3,}ing|\\w+ (?:lesson|tour|show|class|walk))\\b`;
const AFTER_AN_HOUR = new RegExp(
  `(?<=\\b(?:at|by|until|to) ${CLOCK})\\s+(?=${DOES})`,
  "gu",
);
/** "At 10 Saturday and lunch at 1": the day is of what was said before it. */
const DAY_OF_IT = `(?:(?:this|next|the) )?(?:${DAY}|next day|same day|today|tomorrow|tonight)(?: (?:morning|afternoon|evening|night))? (?:and|then|but|before|after)\\b`;
/** "Sledding at 11 karaoke at 9 PM": an hour each, so it is two things. */
const BETWEEN_HOURS = new RegExp(
  `(?<=\\b(?:at|by) ${CLOCK})\\s+(?!${DAY_OF_IT}|(?:[apAP]\\.?[mM]\\b|be\\b|arriv|land|end|leav|start|meet (?:at|in)\\b|sharp\\b|change\\b|rest\\b|relax|shower|nap\\b|freshen|unwind))(?=(?:(?!\\b(?:at|by) ${CLOCK}).)+\\bat ${CLOCK})`,
  "giu",
);
const BEFORE_AN_HOUR = new RegExp(`\\s+(?=at ${CLOCK})`, "gu");
const BEFORE_A_DAY = new RegExp(
  `(?<!\\b(?:to|until|till|through|thru|and|or|every|by|from|of|for|the|this|next))\\s+(?=(?:on )?${DAY}\\b)`,
  "giu",
);
const HAS_CLOCK = new RegExp(`\\b(?:at|by|until) ${CLOCK}`, "u");
const STARTS_WITH_DAY = new RegExp(`^(?:so |on )*${DAY}\\b`, "iu");
const STARTS_WITH_CLOCK = new RegExp(
  `^(?:(?:so |on )*${DAY}\\b,? )?at ${CLOCK}`,
  "iu",
);
const ONLY_WHEN = new RegExp(
  `\\b(?:on|so|at|by|we|I|${DAY}|morning|afternoon|evening|night|today|tonight|tomorrow|${CLOCK})\\b`,
  "giu",
);
/** Whether something is said yet, beside when it is. */
const isWhole = (words: string) => {
  const what = words.replace(ONLY_WHEN, " ").trim();
  return /\p{L}{3}/u.test(what) && !isHalfSaid(what);
};

const GOING =
  /^(?:(?:we|i)(?:'ll|'re)? )?(?:get|go|head|return|back|drive|take|make (?:(?:my|our) )?way|walk)\b/i;
const THEN_READY =
  /^\s+(?=(?:prepare for|get(?:ting)? (?:ready|dressed)|tak(?:e|ing) (?:[\w']+ ){0,3}(?:photos?|pictures?|pics?))\b)/i;
const BED =
  /\b(?:hotel|lodge|inn|resort|airbnb|cabin|chalet|motel|condo|house)\b/i;

/** Where the next thing starts, or null while the words go on. */
function isBreak(before: string, after: string): boolean {
  if (/[,;]\s*$/.test(before)) return false;
  const last = before.toLowerCase().match(/[\p{L}']+$/u)?.[0] ?? "";
  if (last === "and") {
    // "Go up to the room and get ready for the opera": the way there ends there.
    const way = before.replace(/\s+and$/i, "").trim();
    return THEN_READY.test(` ${after}`) && GOING.test(way) && isWhole(way);
  }
  if (JUST_LEAVE.test(before)) return true;
  if (GOES_ON.has(last) || !isWhole(before)) return false;
  // "After skiing get hot chocolate" says when, and then what.
  if (/^(?:right |just )?(?:after|before)\b/i.test(before)) {
    return HAS_CLOCK.test(before);
  }
  // "Harbor Hotel check in 3pm" is one thing.
  if (/^check/i.test(after)) return HAS_CLOCK.test(before);
  return (
    HAS_CLOCK.test(before) ||
    before.trim().split(/\s+/).length > 1 ||
    /^(?:tak|get|go|have)/i.test(after)
  );
}

const DINNER_WHICH = new RegExp(
  `^(.*?)((?:the |our )?${MEAL}|show|concert|tour|lesson),? which (?:is|starts|begins)(?: gonna be| going to be)? ((?:at|on) .+)$`,
  "iu",
);

/** "Leave at 8 drive to Vermont" is the drive, at 8. */
const JUST_LEAVE = new RegExp(
  `^(.*?)(?:(?:we|I|i)(?:'re|'ll)? )?(?:leave|leaving|head out|set off)(?: the house| home)? (at ${CLOCK})$`,
  "u",
);
const DRIVE = /^(?:drive|driving|take|catch|head|go) /i;

/** Each thing in a sentence that was said without a stop, in order. */
export function partRunOn(sentence: string): string[] {
  const which = sentence.match(DINNER_WHICH);
  if (which) {
    const [, before, what, when] = which;
    const isFor = /\b(?:for|before|to)\s+$/i.test(before);
    return isFor
      ? [...partRunOn(before + what), `${what} ${when}`]
      : partRunOn(`${before}${what} ${when}`);
  }
  const at = new Set<number>();
  const mark = (pattern: RegExp, isOne: (index: number) => boolean) => {
    for (const { index } of sentence.matchAll(pattern)) {
      if (isOne(index)) at.add(index);
    }
  };
  const lastOne = (index: number) =>
    Math.max(0, ...[...at].filter((one) => one < index));
  const before = (index: number) =>
    sentence.slice(lastOne(index), index).trim();

  if (STARTS_WITH_DAY.test(sentence)) {
    mark(BEFORE_A_DAY, (index) => isWhole(before(index)));
  }
  mark(NEXT, (index) => isBreak(before(index), sentence.slice(index).trim()));
  if (STARTS_WITH_CLOCK.test(sentence)) {
    mark(BEFORE_AN_HOUR, (index) => {
      const said = before(index);
      return HAS_CLOCK.test(said) && isWhole(said);
    });
  } else {
    mark(AFTER_AN_HOUR, (index) => isWhole(before(index)));
    mark(BETWEEN_HOURS, (index) => {
      const [next = ""] = sentence.slice(index).trim().split(/\s+/);
      return !GOES_ON.has(next.toLowerCase()) && isWhole(before(index));
    });
  }
  if (at.size === 0) return [sentence];
  const places = [0, ...[...at].sort((a, b) => a - b), sentence.length];
  const parts = places.slice(1).map((end, index) =>
    sentence
      .slice(places[index], end)
      .trim()
      .replace(/\s+and$/i, ""),
  );
  return together(parts);
}

const WAKES = new RegExp(`\\b(?:wake|get) up at ${CLOCK}$`, "iu");
const A_MEAL = new RegExp(
  `^(?:(?:have|get|eat|grab|make) )?(?:[\\w']+ ){0,2}(?:${MEAL}|coffee)\\b`,
  "iu",
);

/** Puts back what is one thing after all. */
function together(parts: string[]): string[] {
  const things: string[] = [];
  for (const part of parts) {
    const last = things.at(-1);
    const [, when, at] = last?.match(JUST_LEAVE) ?? [];
    if (last === undefined) things.push(part);
    else if (at && DRIVE.test(part) && !HAS_CLOCK.test(part)) {
      things[things.length - 1] = `${when}${part} ${at}`;
    } else if (/^check(?:ing)? in$/i.test(part) && BED.test(last)) {
      const [, , where = last] =
        last.match(/^(.*?)(?:get|arrive|go|head|come) (?:to|at) (.+)$/i) ?? [];
      const [, on = ""] =
        last.match(/^(.*?)(?:get|arrive|go|head|come) /i) ?? [];
      things[things.length - 1] = `${on}check in at ${where}`;
    } else if (WAKES.test(last) && A_MEAL.test(part) && !HAS_CLOCK.test(part)) {
      // "Wake up at 8 get breakfast" is breakfast, and up at eight.
      things[things.length - 1] = `${last} and ${part}`;
    } else if (isStep(last.split(/,\s*/).at(-1) ?? "")) {
      // Its steps stay in one line, and are read there.
      things[things.length - 1] = `${last}, ${part}`;
    } else things.push(part);
  }
  return things;
}
