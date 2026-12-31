/** All that is turned into plain words before either reader reads it. */
import { asAllPacked } from "./done-packing";
import { withNotPacked } from "./not-packed";
import { type IsOn, withSwaps } from "./swapped";
import { STARTS, type Turn, type Turned } from "./turned";
import { asDressed } from "./worn-words";

/** "Get dressed for the show, a wig and boots and take photos". */
const DRESSED_THEN = new RegExp(
  `${STARTS}((?:(?:get(?:ting)?|be(?:ing)?) )?(?:all )?dressed(?: up)? for [^.;!?\\n]+?)(?:\\s*,\\s*(?:and\\s+)?|\\s+and\\s+)(?:then\\s+)?(?=(?:take|get|go|have|do|head|meet|drive|leave|grab|eat|watch|see|stop|walk|pick|call|buy|hang out|relax)\\b)`,
  "gi",
);

/** What is worn is one thing, and what is done after it another. */
function withDressed(text: string): Turned {
  const turns: Turn[] = [];
  const plain = text.replace(
    DRESSED_THEN,
    (all: string, before: string, _asks: string, first: string) => {
      const to = asDressed(first);
      if (to === first) return all;
      turns.push({ from: first, to });
      return `${before}${to}. `;
    },
  );
  return { plain, turns };
}

/** What is said of all of it, right before what stays out. */
const ALL_IS =
  "\\b(?:everything|all(?: of it)?|the rest|packed(?: up)?|packing|done|ready|in|already|now|bag|(?:suit)?case|carry[- ]?on|backpack|tote|purse|duffel|trunk)";
/** Words that say when or where: "all packed, bar at nine" is a bar. */
const NO_THING =
  "(?:at|with|for|in|on|by|near|and|or|then|is|was|opens?|tonight|today|tomorrow|later|after|before|this|that|crawl|hop|hopping|tour|food|\\w+day|\\d\\S*)\\b";
const BAR = new RegExp(
  `(${ALL_IS})(?:([.,;]?) bar(?:ring)?(?= (?:the|my|our|his|her|their|these|those)\\s)|(,?) bar(?:ring)?(?= (?!${NO_THING})\\S+(?: (?!${NO_THING})\\S+)?(?:\\s*(?:[.,;!]|$)| (?:and|but|so) (?:we|i|let['’]s)\\b)))`,
  "gi",
);
const OF_ALL =
  /\b(?:everything|all|the rest|packing|(?:i|we)(?:['’](?:m|re)| am| are) packed)\b/i;

/** "Everything's packed bar the kite": no reader knows that word for it. */
function withExcept(text: string): Turned {
  const turns: Turn[] = [];
  const plain = text.replace(
    BAR,
    (all: string, before: string, stop = "", comma = "", ...at: unknown[]) => {
      const from = at.find((one) => typeof one === "number") ?? 0;
      if (!OF_ALL.test(text.slice(0, from + before.length))) return all;
      const to = `${before}${stop || comma} except`;
      turns.push({ from: all, to });
      return to;
    },
  );
  return { plain, turns };
}

export function inPlainWords(spoken: string, isOn?: IsOn): Turned {
  const but = withExcept(spoken);
  // "Finish packing but leave the kite out" is heard as a whole.
  const packed = withNotPacked(asAllPacked(but.plain));
  const swapped = withSwaps(packed.plain, isOn);
  const { plain, turns } = withDressed(swapped.plain);
  return {
    plain,
    turns: [...but.turns, ...packed.turns, ...swapped.turns, ...turns],
  };
}
