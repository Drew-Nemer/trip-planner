/**
 * Hears a thing taken back while it is being said: "jeans, I mean leggings",
 * "three hats, actually two", "boots, never mind the boots". Each of these
 * would leave an odd new thing on the list: "Actually two".
 */
import { isDescribedName } from "@/features/packing/words";

const NUMBER =
  "(?:\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
const OH = "(?:no|nope|oh|oops|wait|sorry|actually|well)";
const MEANT = "(?:i mean(?:t)?|make that|or rather|rather)";
const FIX = new RegExp(
  `([^,.;\\n]+?)[,.]?\\s+((?:${OH}[\\s,]+)*(?:${MEANT}|${OH})[\\s,]+)([^,.;\\n]+)`,
  "gi",
);
const IS_MEANT = new RegExp(`${MEANT}|no,? wait|wait,? no`, "i");
const ARTICLE = /^(?:the|my|our|an?|some)\s+/i;
const ONES = /^(.+?) ones?$/i;
const COUNTED = new RegExp(`^(${NUMBER}|an?)\\s+(\\S.*)$`, "i");
const COUNT = new RegExp(`^${NUMBER}(?: of them)?$`, "i");

/** The thing by itself, without "the" and without how many. */
const bare = (words: string) =>
  words.replace(ARTICLE, "").replace(COUNTED, "$2");

/** "Pack jeans" ends with a thing: where it begins, or -1. */
function thingIn(words: string): number {
  const starts = [
    0,
    ...[...words.matchAll(/\s+/g)].map((one) => one.index + one[0].length),
  ];
  return starts.find((at) => isDescribedName(bare(words.slice(at)))) ?? -1;
}

/** What stands there instead of the thing, or null where nothing is fixed. */
function fixed(thing: string, isMeant: boolean, now: string): string | null {
  const [, count, name = thing] = thing.match(COUNTED) ?? [];
  if (count && COUNT.test(now)) return `${now} ${name}`;
  const [, , same] = now.match(COUNTED) ?? [];
  const last = (words: string) => words.toLowerCase().split(/\s+/).at(-1);
  if (count && same && last(same) === last(name)) return now;
  // "The brown boots, no, the black ones."
  const [, look] = now.replace(ARTICLE, "").match(ONES) ?? [];
  if (look && isDescribedName(`${look} ${last(name)}`)) {
    return `${look} ${last(name)}`;
  }
  return isMeant && isDescribedName(now.replace(ARTICLE, "")) ? now : null;
}

/** "The camera, scratch that": it is as if it had not been said. */
const UNSAID = new RegExp(
  `([^,.;\\n]+)[,.]?\\s+(?:${OH}[\\s,]+)*(?:(?:scratch|forget|cancel|never ?mind) (?:that|it|this)|never ?mind)(?: one)?(?=\\s*(?:[,.;\\n]|$))`,
  "gi",
);
/** "Boots, wait, also a robe": nothing is taken back. */
const MORE = new RegExp(`,?\\s+(?:${OH}[\\s,]+)+(?:and |also )+`, "gi");
const NOT_THIS = new RegExp(
  `(?<!\\b${OH})(?:,\\s*(?:and\\s+)?|\\s+(?=${OH}[\\s,]))(?=(?:${OH}[\\s,]+)*(?:not|never ?mind|forget|scratch|skip|minus) (?:the|my|our|that|those) [^,.;\\n]+)`,
  "gi",
);

/** "The brown boots, not the black ones" keeps one and leaves the other. */
const THIS_NOT_THAT = new RegExp(
  `(^|[.;\\n]\\s*)(?:${OH}[\\s,]+)*((?:the |my )?[^,.;\\n]+?),? not (?:the|my) ([^,.;\\n]+?) ones?(?=\\s*(?:[,.;\\n]|$))`,
  "gi",
);
/** Said while somebody thinks. */
const THINKING =
  /(^|[.;\n]\s*)(?:(?:i mean|you know|well|okay so)[\s,]+)+(?=\S)/gi;
/** "Lunch at the diner on Sunday, I mean the bistro." */
const AT_A_PLACE = /\b(at|to) (?:the )?[^\d,.;]+?(?=\s+(?:on|at|for|in)\b|$)/i;
const NO_PLACE =
  /\d|\b(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|noon|morning|afternoon|evening|night|tomorrow|today)\b/i;
const AN_HOUR = /^\d{1,2}(?::\d\d)?(?:\s?[ap]\.?m\.?)?$/i;
const LAST_HOUR =
  /(\b(?:at|to|by|around) )\d{1,2}(?::\d\d)?(?:\s?[ap]\.?m\b)?(?!.*\d)/i;
/** All that is left of "pack the camera" without the camera. */
const ONLY_A_VERB =
  /^\s*(?:(?:i|we|to|need|have|want|also|and|please|should|let's)\s+)*(?:pack|bring|add|get|take|buy)?\s*$/i;

/** The words as they were meant in the end. */
export const asCorrected = (text: string) =>
  text
    .replace(THINKING, "$1")
    .replace(MORE, ", ")
    .replace(UNSAID, (_, before: string) => {
      const at = thingIn(before);
      const left = before.slice(0, Math.max(at, 0));
      return ONLY_A_VERB.test(left) ? "" : left.replace(/\s*\band\s*$/i, "");
    })
    .replace(THIS_NOT_THAT, (all, start: string, one: string, look: string) => {
      const noun = one.split(/\s+/).at(-1);
      const isThing = isDescribedName(bare(one));
      return isThing ? `${start}${one}. not the ${look} ${noun}` : all;
    })
    .replace(FIX, (all, before: string, how: string, now: string) => {
      const at = thingIn(before);
      const isMeant = IS_MEANT.test(how);
      const thing =
        at < 0 ? null : fixed(before.slice(at), isMeant, now.trim());
      if (thing !== null) return before.slice(0, at) + thing;
      if (isMeant && AN_HOUR.test(now.trim()) && LAST_HOUR.test(before)) {
        return before.replace(LAST_HOUR, `$1${now.trim()}`);
      }
      const isPlace = isMeant && !NO_PLACE.test(now);
      return isPlace && AT_A_PLACE.test(before)
        ? before.replace(AT_A_PLACE, `$1 ${now.trim()}`)
        : all;
    })
    .replace(NOT_THIS, ". ");
