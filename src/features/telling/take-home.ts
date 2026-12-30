/**
 * "I'm going to buy a bottle of maple liqueur" is something to take home, and
 * no plan: it has no hour and no place. With either of them it is one, and
 * "buy sunscreen" is something to do, because it is needed on the trip.
 */
import { isKnownThing } from "@/features/packing/words";
import type { Meaning } from "./meant";

const WILL =
  "(?:(?:i|we)(?:'m| am|'re| are|'ll| will|'d)?\\s+)?(?:(?:also|just|maybe|probably|definitely|going to|gonna|want to|wanna|would like to|like to|love to|hope to|planning to|plan on|might|should|need to|have to|gotta)\\s+)*";
const BUY = "(?:buy|buying|purchase|bring (?:back|home)|take home|by(?= an? ))";
const GET = "(?:get|getting|grab|grabbing|pick up|picking up|find)";

/** What people bring back from a trip, whatever it is called there. */
const SOUVENIR =
  /\b(?:souvenirs?|gifts?|presents?|magnets?|postcards?|mugs?|ornaments?|snow ?globes?|key ?chains?|key ?rings?|stickers?|candles?|cand(?:y|ies)|chocolates?|fudge|taffy|maple|syrup|honey|jam|jelly|salsa|hot sauce|cheese|cheddar|wine|champagne|liquors?|liqueurs?|whiske?y|bourbon|vodka|gin|rum|tequila|beers?|cider|alcohol|(?:bottles?|jars?|box|boxes|bags?|tins?|cans?) of|pottery|keepsakes?|trinkets?|snow ?boots? charm|figurines?)\b/i;
const SAYS_SO =
  /^(?:(?:i|we)(?:'ve| have)? )?(?:(?:just|also) )*(?:got|bought|found|picked up|have) (\S.*?),? (?:to (?:take|bring) (?:back|home)(?: with (?:me|us))?|for (?:the trip|back) home)$/i;
/** Bought there and used there, or a thing to see to. */
const USED_THERE =
  /\b(?:tickets?|passe?s?|groceries|grocery|food|gas|fuel|water|coffee|tea|drinks?|snacks?|ice|batteries|breakfast|brunch|lunch|dinner|dessert|supplies|insurance|rounds?|everyone)\b/i;
/** With one of these it is a plan, which has a day. */
const HAS_TIME =
  /\b(?:(?:mon|tues|wednes|thurs|fri|satur|sun)days?|today|tonight|tomorrow|morning|afternoon|evening|noon|midnight|\d{1,2}(?::\d\d|\s?[ap]\.?m\b)|(?:at|by|around|before|after) \d{1,2})\b/i;
const HAS_PLACE =
  /\s(?:at|from|in|near|by|on the way|along) (?!home\b|a (?:bottle|jar|box|bag)\b)\S/i;
const FOR_SOMEBODY =
  /\sfor (?:my |our )?(?!the\b|a\b|dinner|lunch|breakfast|later|tonight|sale|us\b|me\b|skiing|\w+ing\b)\S/i;

/** "I found a mug for my aunt" is had by now. */
const FOUND = /^(?:(?:i|we)(?:'ve| have)? )?(?:(?:just|also) )*found (\S.*)$/i;
/** "Found a great spot for dinner" is no thing. */
const IS_A_PLACE =
  /\b(?:place|spot|restaurant|bar|caf[eé]|hotel|room|table|deal|time|way|parking|trail|sitter|babysitter)\b/i;

const BUYS = new RegExp(
  `^${WILL}(?:(${BUY})|${GET})\\s+(?:me |us |myself )?(\\S.*)$`,
  "i",
);

/** Drunk there as often as brought home, unless it is said to be a bottle. */
const DRUNK_THERE =
  /\b(?:wine|champagne|liquors?|liqueurs?|whiske?y|bourbon|vodka|gin|rum|tequila|beers?|cider|alcohol|cheese|chocolates?|cand(?:y|ies))\b/i;
const IS_KEPT = /\b(?:bottles?|jars?|tins?|box|boxes) of\b|\bmaple\b/i;

/** "Buy some beer" may be either, so it is asked. Null when it is neither. */
export function takesHome(said: string): Meaning[] | null {
  const text = said
    .replace(/[’‘]/g, "'")
    .trim()
    .replace(/[.!]+$/, "")
    .replace(/ (?:up |over )?there$/i, "");
  // "We got some syrup to take home" says so itself, whatever it is.
  const [, got] = SAYS_SO.exec(text) ?? [];
  if (got && !HAS_TIME.test(got)) {
    return [{ do: "get", things: got, isToCome: true }];
  }
  const [, found] = FOUND.exec(text) ?? [];
  if (found) {
    const isThing =
      SOUVENIR.test(found) || FOR_SOMEBODY.test(found) || isKnownThing(found);
    const isSome = isThing && !IS_A_PLACE.test(found) && !HAS_TIME.test(found);
    return isSome ? [{ do: "get", things: found }] : null;
  }
  const [, isBought, thing] = BUYS.exec(text) ?? [];
  if (!thing || HAS_TIME.test(text) || HAS_PLACE.test(thing)) return null;
  const isForSomebody = FOR_SOMEBODY.test(thing);
  if (/\sfor\s/i.test(thing) && !isForSomebody) return null;
  const isKept = SOUVENIR.test(thing);
  if (!isKept && !isBought) return null;
  if (!isKept && USED_THERE.test(thing)) return null;
  // Gloves are for the trip, unless they are for Mom.
  if (!isKept && isKnownThing(thing) && !isForSomebody) return null;
  const home: Meaning = { do: "get", things: thing, isToCome: true };
  const isEither =
    DRUNK_THERE.test(thing) && !IS_KEPT.test(thing) && !isForSomebody;
  return isEither ? [home, { do: "todo", line: `Buy ${thing}` }] : [home];
}

/** What a thing is said with, and hardly ever a plan: "a jar of", "my". */
const COUNTED = /^(?:an?|some|my|our|two|three|\d{1,2})\s+(?=\S)/i;
/** Something that happens, though it is said with "a" as well. */
export const HAPPENS =
  /(?:\b(?:ride|nap|class|lesson|tasting|walk|hike|trip|drive|session|appointment|meeting|call|visit|stop|break|rest|dip|soak|night|day|morning|party|game|match|bonfire|fire|picnic|show|movie|concert|bite|round|run|look|date|reservation|table|flight|wedding|birthday|interview|treatment|service|parade|fair|festival|tour|dance|swim|photo ?shoot)|ing)s?$/i;
const ENDS_KEPT = new RegExp(`${SOUVENIR.source}(?: for \\S+)?$`, "i");

/**
 * Something named with nothing said of it: "a jar of honey", "my fidget cube".
 * It can be brought, or brought home, and now and then it is a plan. Null for
 * what is as good as always a plan, like "ice castles" or "a sleigh ride".
 */
export function couldBeBrought(said: string): Meaning[] | null {
  const text = said.trim().replace(/[.!]+$/, "");
  const name = text.replace(COUNTED, "");
  const isKept =
    ENDS_KEPT.test(text) || /^(?:bottles?|jars?|box(?:es)?) of\s/i.test(name);
  if (!isKept && name === text) return null;
  if (HAS_TIME.test(text) || HAS_PLACE.test(text)) return null;
  const thing = name.replace(FOR_SOMEBODY, "\n").split("\n")[0];
  if (HAPPENS.test(thing) || thing.split(/\s+/).length > 5) return null;
  const toPack: Meaning = { do: "pack", things: text };
  const plan: Meaning = { do: "plan", line: text };
  if (/^(?:my|our)\s/i.test(text)) return [toPack, plan];
  return [{ do: "get", things: text, isToCome: true }, toPack, plan];
}
