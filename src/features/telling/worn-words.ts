/**
 * Hears what is said of clothes: "I'm wearing the black dress to dinner",
 * "make it red velvet". It is only about clothes where a garment is named, so
 * "make dinner special" is left alone.
 */

import { slotByName } from "@/features/outfits/garments";
import {
  fileItem,
  isDescribedName,
  isKnownThing,
} from "@/features/packing/words";
import type { Meaning } from "./meant";

const DAY =
  "(?:today|tonight|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\\b";
const OUR = "(?:the|my|our|her|his|their)";
const LOOK = "(?:look|outfit)";
/** "Look for somewhere to eat" is a search, and no look for a plan. */
const NO_SEARCH =
  "(?!some(?:where|thing|place)\\b|(?:an? |the )?(?:\\w+ )?(?:places?|spots?|restaurants?|tickets?|deals?)\\b)";
/** "I'm", "we're going to", "Sam is", or nothing before "wearing". */
const WEARS =
  "(?:(?:(?:i|we)(?:'m|'re|'ll|'d| am| are| will| would| might| should| could)?|(\\p{L}+)(?:'s|'ll| is| will| should))(?: (?:be|probably|definitely|maybe|also|just|both|going to|gonna|planning (?:to|on)|thinking of|want to|plan to|like to|have to|need to))* )?(?:wear(?:ing|s)?|dress(?:ed|ing)? in)";
const FOR = "(?:to|for|on|at)";

const says = (words: string) => new RegExp(`^${words}$`, "iu");

export const isGarment = (words: string) => {
  const slot = slotByName(words);
  return slot !== null && slot !== "extra";
};
/** Its last word says what a piece is: "my black boots". */
export const isPiece = (words: string) =>
  isGarment(words.trim().split(/\s+/).at(-1) ?? "");

/** "The black dress red velvet" is that dress, and how it is to look. */
function pieceAndRest(words: string): [what: string, as: string] | null {
  const all = words.trim().split(/\s+/);
  for (let count = all.length - 1; count > 0; count--) {
    const what = all.slice(0, count).join(" ");
    if (isPiece(what)) return [what, all.slice(count).join(" ")];
  }
  return null;
}

type Fields = { things?: string; off?: string; plan?: string; whom?: string };
/** Only what was said, so nothing is there and empty. */
function wear({ things, off, plan, whom }: Fields): Meaning[] {
  // "To dinner with the black boots": they are worn, and not whom she meets.
  const [, to, more] = plan?.match(/^(.+?) with (.+)$/i) ?? [];
  const isMore = more !== undefined && isGarment(more);
  const said = {
    things: isMore ? [things, more].filter(Boolean).join(", ") : things,
    off,
    plan: isMore ? to : plan,
    whom,
  };
  return [
    {
      do: "wear",
      ...Object.fromEntries(Object.entries(said).filter(([, words]) => words)),
    },
  ];
}
const restyle = (what: string, as: string): Meaning[] => [
  { do: "restyle", what, as },
];

/** Nothing from any of them means it was about something else. */
export const WORN: [RegExp, (...found: string[]) => Meaning[]][] = [
  // "For dinner Friday, I'm wearing the black dress", and what it is instead of.
  [
    says(
      `(?:for|to|on|at) (.+?),? ${WEARS} (.+?) (?:instead of|rather than) (.+)`,
    ),
    (plan, whom, things, off) => wear({ things, off, plan, whom }),
  ],
  [
    says(`(?:for|to|on|at) (.+?),? ${WEARS} (.+)`),
    (plan, whom, things) => wear({ things, plan, whom }),
  ],
  [
    says(
      `${WEARS} (.+?) (?:instead of|rather than) (.+?)(?: ${FOR} (?!it\\b)(.+))?`,
    ),
    (whom, things, off, plan) => wear({ things, off, plan, whom }),
  ],
  [
    says(
      `${WEARS} (?:on )?(${DAY}(?: (?:morning|afternoon|evening|night))?),? (.+)`,
    ),
    (whom, plan, things) => wear({ things, plan, whom }),
  ],
  [
    says(`${WEARS} (.+?) (?:on )?(${DAY}.*)`),
    (whom, things, plan) =>
      new RegExp(` ${FOR}(?: |$)`, "i").test(things)
        ? []
        : wear({ things, plan, whom }),
  ],
  [
    says(`${WEARS} (.+?) ${FOR} (?!it\\b|top\\b)(.+)`),
    (whom, things, plan) => wear({ things, plan, whom }),
  ],
  [says(`${WEARS} (.+)`), (whom, things) => wear({ things, whom })],

  // "Outfit for dinner: black dress and heels", with or without the pieces.
  [
    says(
      `(?:(?:make|build|create|put together|plan|style|start)(?: me| us)? )?(?:(?:an?|${OUR}) )?(?:new )?${LOOK} for ${NO_SEARCH}(.+?)(?:(?:,|:| is| will be| with| from| out of| using) (.+))?`,
    ),
    (plan, things) => wear({ things, plan }),
  ],
  [
    says(
      `(?:make|build|create|put together)(?: me)? (?:an?|${OUR}) (?:new )?${LOOK} (?:with|from|out of|using) (.+?)(?: for (.+))?`,
    ),
    (things, plan) => wear({ things, plan }),
  ],
  [
    says(`(?:${OUR} )?(.+?) ${LOOK}(?::| is) (.+)`),
    (plan, things) => (isGarment(things) ? wear({ things, plan }) : []),
  ],

  // On and off.
  [
    says(
      `(?:put|throw) (?:on (.+?)|(.+?) on)(?: ${FOR} (?!it\\b)(.+))?|with (.+)`,
    ),
    (one, other, plan, more) => {
      const things = one ?? other ?? more;
      return isPiece(things) ? wear({ things, plan }) : [];
    },
  ],
  [
    says(
      `(?:add|put) (.+?) (?:to|on|with) (?:${OUR} )?(?:(.+?) )?${LOOK}(?: for (.+))?`,
    ),
    (things, one, other) => wear({ things, plan: one ?? other }),
  ],
  [
    says(
      `(?:take|remove|drop|leave|lose) (.+?) (?:off(?: of)?|from|out of) (?:${OUR} )?(?:(.+?) )?${LOOK}(?: for (.+))?`,
    ),
    (off, one, other) => wear({ off, plan: one ?? other }),
  ],
  [
    says(`(?:take|leave) (?:off (.+?)|(.+?) off)(?: ${FOR} (?!it\\b)(.+))?`),
    (one, other, plan) => {
      const off = one ?? other;
      return isPiece(off) ? wear({ off, plan }) : [];
    },
  ],
  [
    says(`(.+?) instead of (.+?)(?: (?:for|to) (.+))?`),
    (things, off, plan) =>
      isPiece(things) && isGarment(off) ? wear({ things, off, plan }) : [],
  ],
  [
    says("(?:swap|replace|trade)(?: out)? (.+?) (?:for|with) (.+)"),
    (what, to) => (isPiece(what) ? [{ do: "change", what, to }] : []),
  ],

  // How a piece looks.
  [
    says(
      "(?:change|make|switch|turn) the (?:colou?r|look|style|fabric|material|print|pattern|length) of (.+?) (?:to|into) (.+)",
    ),
    (what, as) => (isPiece(what) ? restyle(what, as) : []),
  ],
  [
    says("(?:make|give|turn|color|colour|dye) (.+)"),
    (words) => {
      const found = pieceAndRest(words);
      return found ? restyle(found[0], found[1].replace(/^into /i, "")) : [];
    },
  ],
  [
    says("(.+?) (?:should be|needs to be|(?:is|are) (?:really|actually)) (.+)"),
    (what, as) => (isPiece(what) ? restyle(what, as) : []),
  ],
];

const PUTS =
  "(?:(?:let's|(?:can|could) (?:i|we|you)|(?:i|we)(?:'ll|'d like to| want to| will| could| should| would like to)?) )?";
const TOGETHER: RegExp[] = [
  new RegExp(
    `\\b${PUTS}put (?!together\\b)([^.;]+?) together(?: with ([^.;]+?))?(?=$|[,.;]| (?:for|to|on|and)\\b)`,
    "i",
  ),
  new RegExp(
    `\\b${PUTS}put together ([^.;]+?)(?=$|[,.;]| (?:for|to|on)\\b)`,
    "i",
  ),
  new RegExp(
    `\\b${PUTS}(?:pair(?! of\\b)|match|combine|style) ([^.;]+?) (?:with|and) ([^.;]+?)(?=$|[,.;]| (?:for|to|on)\\b)`,
    "i",
  ),
  new RegExp(
    `\\b${PUTS}(?:use|pick(?! up\\b)|choose|go with|i want) ([^.;]+?)(?= (?:for|to|on)\\b)`,
    "i",
  ),
];

const PUT_ON =
  /^(?:(?:i(?:'ll|'m going to| will| want to)|let me|we'll) )?put(?:ting)? on ((?:my|the|an?|some) .+?) (?=(?:for|to) )/i;

/** "I'm thinking the blue dress and the boots", which is what they'll wear. */
const THINKS_OF =
  /\b(?:i(?:'m| am|'m just)|we(?:'re| are)) thinking(?: (?:of|about|maybe))* ((?:the|my|an?|some) .+)$/i;

const HERS = "(?:the|my|her|his|an?|some|one of)";
/** "For Friday dinner, swap the hoodie for a sweater": what for comes first. */
const CHANGES_FOR = [
  says(
    `(?:for|to|on|at) (.+?),? ${PUTS}(?:swap|replace|trade|change)(?: out)? (.+?) (?:for|with|to) (${HERS} .+)`,
  ),
  says(
    `(?:for|to|on|at) (.+?),? ${PUTS}(?:take off|remove|drop|lose|leave off) (.+?)(?:,? (?:and|but) (?:then )?(?:add|put on|wear) (.+))?`,
  ),
  // Nothing comes off, so what is said first is empty.
  says(`(?:for|to|on|at) (.+?),? ${PUTS}()(?:add|put on) (${HERS} .+)`),
];

/** The same said in one order: what is worn, what comes off, and what for. */
function changedFor(sentence: string): string | null {
  for (const way of CHANGES_FOR) {
    const [, plan, off = "", on] = sentence.match(way) ?? [];
    // "Saturday we ski, and for dinner" is more than what it is for.
    if (!plan || /,|\band\b/i.test(plan)) continue;
    if ((off && !isPiece(off)) || (on && !isPiece(on))) continue;
    if (!on) return `take off ${off} for ${plan}`;
    return `wearing ${on}${off && ` instead of ${off}`} for ${plan}`;
  }
  return null;
}

/**
 * "Put the turtleneck and jeans together for the ferry" is what is worn there.
 * It is said around the clothes, so it is heard before a line is parted.
 */
export function asWorn(sentence: string): string {
  const changed = changedFor(sentence);
  if (changed) return changed;
  const [thought = "", thinks] = sentence.match(THINKS_OF) ?? [];
  if (
    thinks &&
    isPiece(thinks.split(/,| (?=(?:and|with|for|to|the|my) )/i)[0])
  ) {
    return sentence.replace(thought, `I'm wearing ${thinks}`);
  }
  for (const way of TOGETHER) {
    const [all, one, other] = sentence.match(way) ?? [];
    if (!all || !isPiece(one) || (other && !isPiece(other))) continue;
    const things = [one, other].filter(Boolean).join(" and ");
    return sentence.replace(all, `wearing ${things}`);
  }
  // "Put on the red dress for dinner", and not "put on the list".
  const [all, things] = sentence.match(PUT_ON) ?? [];
  const isLook = things?.split(/ and |, /).every(isPiece);
  return all && isLook ? sentence.replace(all, `wearing ${things} `) : sentence;
}

const WORN_KINDS = new Set(["clothing", "shoes", "accessories"]);
/** Worn or held, also what no part of a look is named for: a clutch. */
export const isWorn = (words: string) =>
  isPiece(words) || WORN_KINDS.has(fileItem(words).category);

const CLOTHES_FIRST = /^(.+?) (?:for|to) (?!it\b|wear\b)(\S.*)$/i;
const PLAN_FIRST =
  /^(?:for|to) (.+?),? ((?:the|my|an?|some|her|his) (?!.*\bfor\b).+)$/i;

/** Somebody says what to do with them, which is heard elsewhere. */
const SAID_OF_IT =
  /\b(?:wear\w*|put|pair(?! of\b)|match|combine|style|use|pick|choose|make|build|create|add|take|bring|pack\w*|leave|instead|swap|replace|trade|change|remove|drop|lose|look|outfit|together|i|we|i'm|we're)\b/i;

const GETS_DRESSED =
  /^(?:(?:okay|ok|so|then|and|i'm|we're|time to)[ ,]+)*(?:(?:get(?:ting)?|be(?:ing)?) )?(?:all )?(dressed|ready)(?: up)? for (.+?)[.!]*$/i;
/** Where the plan may end and the clothes begin. */
const THEN_CLOTHES =
  /\s*[,:]\s*(?:(?:in|with|wearing)\s+)?|\s+(?:in|with|wearing)\s+|(?<!\b(?:at|in|on|to|of|by|and|with))\s+(?=(?:the|my|an?)\s)/gi;

/**
 * "Getting dressed for dinner, green dress and boots": what is worn to dinner,
 * and no plan of its own. With an hour it is one, and is left as it is.
 */
export function asDressed(sentence: string, isReady = false): string {
  const [, how, rest] = sentence.trim().match(GETS_DRESSED) ?? [];
  if (!rest || /\d/.test(rest)) return sentence;
  if (/ready/i.test(how) && !isReady) return sentence;
  for (const { index, 0: gap } of rest.matchAll(THEN_CLOTHES)) {
    const pieces = rest
      .slice(index + gap.length)
      .split(/\s*,\s*(?:and\s+)?|\s+(?:and|with)\s+/i);
    const isAll = pieces.every(
      (one) =>
        !/\b(?:in|at|for|to)\b/i.test(one) &&
        (isWorn(one) || isKnownThing(one)),
    );
    if (index > 0 && isAll && pieces.some(isPiece)) {
      return `wearing ${pieces.join(", ")} for ${rest.slice(0, index)}`;
    }
  }
  return sentence;
}

/**
 * "The long dress with silver heels and a clutch for dinner": each piece of it
 * is worn there, and none is only what the first one looks like.
 */
export function dressedFor(sentence: string): string | null {
  const dressed = asDressed(sentence, /[,:]/.test(sentence));
  if (dressed !== sentence) return dressed;
  const [, plan, last] = sentence.match(PLAN_FIRST) ?? [];
  const [, first, other] = plan ? [] : (sentence.match(CLOTHES_FIRST) ?? []);
  const clothes = last ?? first;
  if (!clothes || DOES.test(clothes) || SAID_OF_IT.test(sentence)) return null;
  if (/,|\band\b/i.test(plan ?? other)) return null;
  const pieces = clothes.split(/\s*,\s*(?:and\s+)?|\s+(?:and|with)\s+/i);
  // "For dinner the green dress" is worn. "For dinner the Red Boot" is a place.
  const isOne = plan !== undefined && clothes === clothes.toLowerCase();
  if ((pieces.length < 2 && !isOne) || !pieces.some(isPiece)) return null;
  if (!pieces.every((one) => isWorn(one) || isKnownThing(one))) return null;
  return `wearing ${pieces.join(", ")} for ${plan ?? other}`;
}

/** "Wearing a wig, boots and a cape for the show": all of it is worn there. */
export function wornTogether(sentence: string): string | null {
  const [, clothes, plan] =
    sentence.match(/^wearing ([^.;!?]+?) for ([^,.;!?]+)$/i) ?? [];
  if (!clothes || /\b(?:and|instead of)\b/i.test(plan)) return null;
  const pieces = clothes.split(/\s*,\s*(?:and\s+)?|\s+and\s+/i);
  const isAll = pieces.every((one) => isWorn(one) || isKnownThing(one));
  return isAll && pieces.some(isPiece) ? sentence : null;
}

const SO_MANY = /^(?:each|every|all|the whole|\d+|two|three|four)\b/i;
const SOMEBODY =
  /^(?:(?:my |our )?(?:moms?|mum|mother|dads?|father|sisters?|brothers?|aunt|uncle|grand\w+|nieces?|nephews?|cousins?|friends?|boss|neighbors?|husband|wife|partner|boyfriend|girlfriend|kids?|sons?|daughters?|baby)\b|(?:me|us|him|her|them|you)\b|(?!(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day)\p{Lu})/u;
/** "Boots for skating", and not "a scarf for Mom" or "socks for 3 days". */
export function pieceFor(sentence: string): string | null {
  const [, one, other] = sentence.match(/^([^,.;]+?) for ([^,.;]+)$/i) ?? [];
  // "Dress for dinner" by itself is getting dressed.
  if (!one || !isPiece(one) || /^dress$/i.test(one)) return null;
  if (!isDescribedName(one.replace(/^(?:an?|the|my|some) /i, ""))) return null;
  if (SO_MANY.test(other) || SOMEBODY.test(other)) return null;
  return `wearing ${one} for ${other}`;
}

/** "Buy boots and gloves for the hike" is something to do. */
const DOES =
  /\b(?:buy|get|pick|rent|return|wash|clean|iron|find|order|mend|fix|try|shop)/i;

/** "Black dress and gold heels for dinner": two pieces or more, and what for. */
export function isLookFor(words: string): boolean {
  const [, clothes] = words.match(/^(.+?) for \S/i) ?? [];
  if (!clothes || DOES.test(clothes) || asWorn(words) !== words) return false;
  return dressedFor(words) !== null;
}

/** "Make it red", once nothing else is made of it. */
export const IT_LOOKS: [RegExp, (...found: string[]) => Meaning[]] = [
  says("(?:make|give|turn) (it|that|them|this|those) (?:into )?(.+)"),
  restyle,
];

/** "Dinner in the red dress" is dinner, and what is worn to it. */
export function plansInClothes(
  words: string,
): [plan: string, clothes: string] | null {
  const [, plan, clothes] =
    words.match(/^(.+?) in ((?:the|my|an?|our|her|his) .+)$/i) ?? [];
  return clothes && isPiece(clothes) ? [plan, clothes] : null;
}

/** Says what for, and waits for the clothes: "For dinner", "Friday's look". */
const WHAT_FOR = says(
  `(?:for|to|on|at) .+|(?:(?:an?|${OUR}) )?(?:new )?${LOOK} for ${NO_SEARCH}.+|.+ ${LOOK}`,
);
export const saysWhatFor = (words: string) => WHAT_FOR.test(words);
