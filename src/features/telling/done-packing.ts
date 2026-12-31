/**
 * "I'm done packing, except for my charger." It says "everything" without the
 * word, and the charger is the one thing that must not be ticked.
 */
import type { PackingItem } from "@/lib/database.types";
import { EXCEPT, isAllOfIt, isAmong, thingsOnly } from "./all-of-it";
import { thingsCalled } from "./called";
import type { Meaning, Meant } from "./meant";
import { areNames, FOR_LATER, isOnlyReason, WHAT_STAYS } from "./not-packed";

const APOSTROPHE = "['’]";
const SO_FAR = "(?: all| already| now| finally| both| just)*";
const WE = `(?:i|we)(?:${APOSTROPHE}(?:m|re|ve)| am| are| have)?`;
const A_BAG =
  "(?:the|my|our) (?:[\\w-]+ ){0,3}?(?:bag|suitcase|case|luggage|trunk|carry[- ]?on|backpack|tote|cooler|duffel|purse|pouch|kit)";
/** Where it ends, or what stays out follows. "For tonight" is not all of it. */
const ENDS = `(?= *(?:$|[.,;!\\n]|(?:and|but|so)\\b)|${EXCEPT} )`;
const ALREADY = "(?: now| already| up)*";
/** How it starts: with a "so", or after something else that was told. */
const STARTS =
  "(^\\s*(?:(?:okay|ok|so|yes|yay|hey|alright|and|well|i think)\\b[\\s,]*)*|\\s(?:and|but)\\s+)";

const DONE = `(?:done|finished|through)(?: with)?`;
const MY = "(?: (?:all )?(?:my|our|the|of my|of the))?";
const IS_DONE = new RegExp(
  `${STARTS}(?:(?:${WE}${SO_FAR} |all )?${DONE}${MY} packing${ALREADY}|(?:${WE}${SO_FAR} )?set with${MY} packing|all set with${MY} packing|(?:(?:all|my|our|the) )*packing(?:${APOSTROPHE}s| is| has been)?${SO_FAR} (?:done|finished|complete|over with)${ALREADY}|(?:i|we)(?:${APOSTROPHE}ve| have)?${SO_FAR} packed(?=${EXCEPT} ))${ENDS}`,
  "gi",
);
const BAG_IS_DONE = new RegExp(
  `${STARTS}(?:${WE}${SO_FAR} |all )?${DONE} packing (${A_BAG})${ALREADY}${ENDS}`,
  "gi",
);
/** "When I'm done packing" is still to come, and "are we done?" asks. */
const NOT_YET =
  /^\W*(?:(?:okay|ok|so|and|but)\W+)*(?:when|whenever|once|after|if|before|until|till|unless|as soon as|by the time|remind|are|is|have|did)\b|\?\s*$/i;
const ONE_SENTENCE = /(?:[^.!?\n]|\.(?=\d))+[.!?\n]*/g;

const ALL_OF_IT =
  "(?: (?:everything(?: else)?|all of it|it all|all|the rest|all (?:my|the|our) (?:things|stuff|clothes)))?";
/** "And head out at nine", which is told next and stays in. */
const GO_ON =
  "(?:,|,? and|,? then)+ (?=(?:(?:i|we|let's|i'll|we'll) )?(?:head|go|get|leave|drive|meet|start|have|eat|take|put|call|check)\\b)";
/** "Finish packing and leave the kite out": all is packed but the kite. */
const BUT_LEAVE = new RegExp(
  `${STARTS}(?:(?:please|just|now) )*(?:(?:${WE}${SO_FAR} |all )?(?:done|finish(?:ed)?)(?: with)?|finish) packing${ALL_OF_IT}${ALREADY},?(?: (?:and|but|then|just))* (?:(?:leave|leaving|keep|keeping) (?:out ([^.;!?\\n]+?)|([^.;!?\\n]+?) out)|(?<=(?:,|\\b(?:and|but|then)) )${WHAT_STAYS} (?:stays?|(?:is |are )?staying) out)(?:${FOR_LATER})?(?:(?=\\s*(?:[.;!\\n]|$))|(${GO_ON}))`,
  "gi",
);

/** The same as one sentence, or as she said it where that loses a plan. */
function allButThis(
  all: string,
  before: string,
  last = "",
  first = "",
  own = "",
  more = "",
): string {
  if (own && !areNames(own)) return all;
  const thing = last || first || own;
  const at = all.lastIndexOf(thing);
  const behind = all.slice(at + thing.length, all.length - more.length);
  if (isOnlyReason(behind)) {
    return `${before}everything is packed except ${thing}${more && ". "}`;
  }
  const from = own ? at : all.search(/\b(?:leav|keep)/i);
  return `${before}everything is packed, ${all.slice(from)}`;
}

/** "I'm done packing" in the words that both readers know. */
export const asAllPacked = (text: string) =>
  text.replace(ONE_SENTENCE, (one) =>
    NOT_YET.test(one)
      ? one
      : one
          .replace(BUT_LEAVE, allButThis)
          .replace(IS_DONE, "$1everything is packed")
          .replace(BAG_IS_DONE, "$1$2 is packed"),
  );

/** What leaves something out, wherever it is said. */
const LEAVES_OUT =
  /(?:\b(?:except(?:ing)?(?: for)?|apart from|aside from|but not|but for)|(?<=\S[\s,]+)(?:besides|other than|minus))\s+([^.;!?\n]+)/gi;
const BETWEEN =
  /\s*,\s*(?:(?:and|but|then|so)\s+)?|\s+(?:and|or|but|then|so)\s+/i;
const GOES_ON =
  /(?:^|\s)(?:i|we|it|they|that|which|is|are|goes?|put|pack(?:ed)?|add|remind|move|take|in|into|to|at|call|buy)\b|['’](?:s|m|re|ve|ll)\b/i;
/** "Except the hat, that goes in the tote" says itself where the hat is. */
const SAYS_WHERE =
  /\b(?:which|that|those|these|this|it|they)(?: ones?)?(?:['’]s| is| are)?(?: \w+)? (?:goes?|going|belongs?|in)\b|\bput (?:it|that|them|those)\b/i;

/** The things that are left out somewhere, each in her words. */
function leftOutOf(text: string): string[] {
  return [...text.matchAll(LEAVES_OUT)].flatMap(([, tail]) => {
    if (SAYS_WHERE.test(tail)) return [];
    const [first, ...others] = tail.split(BETWEEN);
    const end = others.findIndex((part) => GOES_ON.test(part));
    const more = end < 0 ? others : others.slice(0, end);
    return [first, ...more].map(thingsOnly).filter(Boolean);
  });
}

/**
 * What is named after "except" is never ticked and never put in a bag, also
 * where nobody said "everything". With "everything" it is seen to elsewhere.
 */
export function withNoneLeftOut(
  read: Meant[],
  text: string,
  things: PackingItem[],
): Meant[] {
  const out = read.some(isAllOfIt) ? [] : leftOutOf(text);
  if (out.length === 0) return read;
  const isOut = (thing: string) => isAmong(thing, out.join(" "));
  const asLeft = (thing: string): Meaning => {
    const name = thing.replace(/^(?:the|my|our)\s+/i, "");
    const isListed = thingsCalled(name, things, undefined).length > 0;
    return { do: isListed ? "unpack" : "pack", things: thing };
  };
  return read.flatMap((one) => {
    const [first] = one.may;
    if (first?.do !== "pack" || !(first.isPacked || first.bag)) return one;
    const all = first.things.split(BETWEEN);
    const left = all.filter(isOut);
    if (left.length === 0) return one;
    const rest = all.filter((thing) => !isOut(thing)).join(", ");
    return [
      ...(rest ? [{ ...one, may: [{ ...first, things: rest }] }] : []),
      ...left.map((thing) => ({ said: thing, may: [asLeft(thing)] })),
    ];
  });
}
