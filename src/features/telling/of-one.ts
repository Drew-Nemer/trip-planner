/**
 * What is said of the one plan she has picked: "8 instead", "Sunday at 2",
 * "it's booked", "call it Ice skating". It needs no name, so nobody is asked
 * which plan is meant, and most of it needs no model either.
 */
import type { Activity } from "@/lib/database.types";
import { plansCalled, wordsOf } from "./called";
import { type Facts, IT } from "./facts";
import type { Meaning, Meant } from "./meant";
import { newTime } from "./new-time";
import { plainTimes, withoutFillers } from "./spoken";
import { asCorrected } from "./taken-back";
import { besidePlan } from "./told-plans";
import { plainAsk } from "./wishes";

const THIS = "(?:it|this|that)";
const ITS_TIME = "(?:the|its) (?:time|day|date|hour)";

/** What stands before the new time: "make it", "it's now", "moved to". */
const BEFORE = [
  /^(?:it|this|that|they)(?:'s|'ll be| is| are| will be| got| was)?(?: been)?\b\s*/i,
  new RegExp(`^${ITS_TIME}(?:'s| is)?(?: now)?\\b\\s*`, "i"),
  new RegExp(
    `^(?:move|push|change|switch|shift|bump|reschedule|make|put|set)(?: (?:${THIS}|${ITS_TIME}))?\\b\\s*`,
    "i",
  ),
  /^(?:moved|changed|rescheduled|pushed|starts?|starting|begins?|goes|now|actually|on|at|to|for)\b\s*/i,
];
const AFTER = /[\s,]+(?:instead(?: of .+)?|now|after all|please)[\s.!]*$/i;
/** "Sunday, not Saturday": what it was she need not say. */
const NOT_THAT =
  /[\s,]+(?:and )?not (?:(?:on|at) )?(?:\w+day|\d[\d:]*(?: ?[ap]m)?)[\s.!]*$/i;

const DROPPED = new RegExp(
  [
    `(?:cancel|delete|remove|drop|skip)(?: ${THIS})?`,
    `take ${THIS} (?:off|out)(?: (?:of )?the (?:plan|list|trip))?`,
    "(?:we|i)(?:'re| are|'m| am) not (?:going|doing (?:it|this|that))(?: any ?more| after all)?",
    "(?:it|this|that)(?:'s| is| got| was) (?:off|cancel?led|not happening)(?: now)?",
    "cancel?led",
  ]
    .map((one) => `^${one}$`)
    .join("|"),
  "i",
);
const NOT_BOOKED =
  /^(?:(?:it|this|that|we|i)(?:'s| is|'ve| have)? ?)?(?:not|isn't|haven't)(?: been)? (?:booked|reserved)(?: (?:it|this|that))?(?: yet)?$/i;
const BOOKED =
  /^(?:(?:it|this|that|we|i)(?:'s| is|'ve| have| got)? ?)?(?:already |just |now )?(?:booked|reserved|confirmed)(?: (?:it|this|that))?(?: (?:already|now))?(?: (?:for|at) (.+))?$/i;
const CALLED =
  /^(?:call (?:it|this|that)|name it|rename (?:(?:it|this|that) )?(?:to )?|(?:it|this|that)(?:'s| is) (?:really |actually )?called|change the name to|the name is) ?(\S.*)$/i;
const ENDS =
  /^(?:it )?(?:goes )?(?:until|till|ends?(?: now)? (?:at|around)|(?:it's |we're )?(?:over|done) (?:at|by)) (.+)$/i;

/** "It's at 5 now" is "5", which is all that is new. */
function onlyNew(words: string): string {
  let left = words.replace(AFTER, "");
  for (let before = ""; before !== left; ) {
    before = left;
    for (const one of BEFORE) left = left.replace(one, "");
  }
  return left.trim();
}

/** What one part of it comes to, or null where the rules can't say. */
function meaningOf(
  part: string,
  about: Activity,
  facts: Facts,
): Meaning | null {
  const words = plainAsk(withoutFillers(part)).replace(/[\s.!]+$/, "");
  if (DROPPED.test(words)) return { do: "drop", what: "it" };
  if (NOT_BOOKED.test(words)) return { do: "book", what: "it", isNotYet: true };
  const [isBooked, when] = words.match(BOOKED) ?? [];
  const isTime = (to: string) =>
    Boolean(besidePlan(to, about, facts) ?? newTime(to, about, facts.around));
  if (isBooked && !when) return { do: "book", what: "it" };
  if (when && isTime(when)) return { do: "book", what: "it", to: when };
  const [, name] = words.match(CALLED) ?? [];
  if (name) return { do: "change", what: "it", to: name, isName: true };
  const [, until] = words.match(ENDS) ?? [];
  if (until) {
    const was = { ...about, start_time: about.end_time ?? about.start_time };
    const ends = newTime(until, was, facts.around)?.start_time?.slice(0, 5);
    return ends ? { do: "change", what: "it", to: "", ends } : null;
  }
  const to = shiftIn(words) ?? onlyNew(words);
  return isTime(to) ? { do: "change", what: "it", to } : null;
}

const SHIFTED =
  /^(?:(?:move|push|bring|pull|shift|bump|make|put)(?: (?:it|this|that))? ?)?(up|back|forward)?(?: by)? ?((?:an?|half an?|\d+|two|three)(?: and a half)? (?:hours?|minutes?|mins?|days?))(?: (later|earlier))?$/i;

/** "Push it back an hour" is "an hour later". */
function shiftIn(words: string): string | null {
  const [, way = "", much, said] = words.match(SHIFTED) ?? [];
  if (!much || !(way || said)) return null;
  return `${much} ${said ?? (/^back$/i.test(way) ? "later" : "earlier")}`;
}

const PARTS = /(?:,\s*(?:and\s+)?|\s+and\s+|[.;!]+\s+|\n+)/i;

/**
 * What a few plain words about the picked plan mean. Null when any of it takes
 * more than rules, or two parts of it say the same thing twice.
 */
export function readOfOne(text: string, facts: Facts): Meant[] | null {
  const { about, around } = facts;
  if (!about) return null;
  const parts = asCorrected(plainTimes(text))
    .replace(NOT_THAT, "")
    .split(PARTS)
    .filter(Boolean);
  const told: Meant[] = [];
  const said = new Set<string>();
  for (const part of parts) {
    const meaning = meaningOf(part, about, facts);
    if (!meaning) return null;
    const time =
      meaning.do === "change" && meaning.to && !meaning.isName
        ? Object.keys(newTime(meaning.to, about, around) ?? { start_time: 0 })
        : [`${meaning.do} ${"ends" in meaning ? "until" : ""}`];
    if (time.some((one) => said.has(one))) return null;
    for (const one of time) said.add(one);
    told.push({ said: part, may: [meaning] });
  }
  return told.length > 0 ? told : null;
}

/** Said of a plan as such, and not of a thing or of another plan. */
const NO_NAME = /^(?:time|day|date|hour|start|end|name|event)$/i;

/**
 * The same meaning with "it" for the picked plan, where it is about that one:
 * it is named, or nothing is. Null where it is about something else, also when
 * another plan is named by its day.
 */
export function asOfOne(meaning: Meaning, facts: Facts): Meaning | null {
  const { about, plans, around } = facts;
  if (!about) return null;
  if (!/^(?:change|book|drop)$/.test(meaning.do) || !("what" in meaning)) {
    return null;
  }
  const what = meaning.what ?? "";
  if (IT.test(what)) return null;
  const words = wordsOf(what);
  const isNameless =
    words.length === 0 || (words.length === 1 && NO_NAME.test(words[0]));
  const isIt =
    isNameless ||
    plansCalled(what, plans, around).some(({ id }) => id === about.id);
  return isIt ? ({ ...meaning, what: "it" } as Meaning) : null;
}
