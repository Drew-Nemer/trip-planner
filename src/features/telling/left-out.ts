/**
 * What was said and is in none of the rows that came back. A model that reads
 * a long dictation now and then stops before its end, and says nothing of it.
 * She has to see that, or she finds out on the day.
 */
import { isHalfSaid } from "@/features/add-plan/shorten";
import { wordsOf } from "./called";
import type { Meaning, Meant } from "./meant";
import { partRunOn } from "./run-on";

const PARTS =
  /[.!?;\n]+(?=\s|$)|,|\s+(?=(?:and |but |plus )?then )|\s+(?:and|plus)\s+/i;
/** Says when, or nothing at all, and names no plan. */
const SAYS_NOTHING = new Set(
  `i we you they he she it its that this these those there here is are was be been
  am will would can could should shall may might must have has had do does did done
  go going goes gonna want wants need needs like let lets get gets got getting take
  make think guess know see say said mean okay ok so um uh hmm well oh hey yeah yes
  no nope not just also too maybe probably then after before again first next last
  finally really very pretty super kind sort bit lot some any all both more much
  if when where what who how why which because since until till while about around
  by from into up down out over off back thing things stuff anyway please thanks
  thank sorry wait actually scratch love great fun nice good cool excited happy
  sure day days time morning noon midnight afternoon evening night tonight today
  tomorrow am pm oclock one two three four five six seven eight nine ten eleven
  twelve fifteen thirty forty half quarter hour hours minute minutes monday tuesday
  wednesday thursday friday saturday sunday me us him her them your his their im
  were well ive ill dont cant wont thats`.split(/\s+/),
);

/** "Skiing" and "ski" start the same, and so do "sled" and "sledding". */
const isLike = (one: string, other: string) =>
  one.startsWith(other.slice(0, 4)) || other.startsWith(one.slice(0, 4));
export const tellingWords = (text: string) =>
  wordsOf(text)
    .map((word) => word.replace(/'/g, ""))
    .filter((word) => !SAYS_NOTHING.has(word) && !/^\d/.test(word));

/** Says how they get to it, or that it is a plan, and nothing more of it. */
const SAYS_SO_LITTLE = new Set(
  `plan plans planning planned book booked booking reserve reserved reservation
  reservations schedule scheduled set add put remind remember looking forward start
  starts starting begin begins end ends ending finish leave leaves leaving arrive
  arrives arriving head heading heads grab catch visit visiting check checking see
  seeing watch watching try hit stop swing come coming meet meeting stay staying
  spend spending walk walking drive driving ride riding eat eating place spot trip
  change move moved push make cancel pack packed packing bring bringing buy bought
  bag suitcase list home table bed supper dressed`.split(/\s+/),
);

const HAS_WHEN =
  /\b(?:at|by|around) \w|\b\d|(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/i;

const isIn = (word: string, known: string[]) =>
  known.some((one) => isLike(word, one));

/** Whether her words for one thing say more of it than what is kept. */
export function saysMore(said: string, kept: string): boolean {
  const known = tellingWords(kept);
  return tellingWords(said).some(
    (word) => !SAYS_SO_LITTLE.has(word) && !isIn(word, known),
  );
}

/** What she named in a list, "the boots and the charger", and is not kept. */
export function notListed(said: string, kept: string): string[] {
  const known = tellingWords(kept);
  return said
    .replace(/[’‘]/g, "'")
    .split(PARTS)
    .map((part) => part.trim())
    .filter((part) => {
      const words = tellingWords(part).filter(
        (word) => !SAYS_SO_LITTLE.has(word),
      );
      return words.length > 0 && !words.some((word) => isIn(word, known));
    });
}

/** Gives a reason for what she told, and tells nothing by itself. */
const IS_WHY = /^(?:because|'cause|since|as|so|if|unless|in case)\b/i;

const OF_THINGS = new Set<Meaning["do"]>([
  "pack",
  "unpack",
  "leave",
  "get",
  "wear",
]);

/**
 * The same rows, and one more for each thing she named that is in none of the
 * answers. The rules read so where no model does: "the dress with heels" must
 * not come back as the heels alone, and nothing said of it.
 */
export const withWhatIsLost = (told: Meant[]): Meant[] =>
  told.flatMap((one) => {
    if (!one.may.some((may) => OF_THINGS.has(may.do))) return [one];
    const kept = one.may
      .flatMap((may) => Object.values(may))
      .filter((field) => typeof field === "string")
      .join(" ");
    const lost = one.said
      .split(/\s+with\s+/i)
      .flatMap((part) => notListed(part, kept))
      .filter((part) => !IS_WHY.test(part));
    return [one, ...lost.map((said): Meant => ({ said, may: [] }))];
  });

/** A text in the parts that each tell one thing, as far as that shows. */
export const partsOf = (text: string): string[] =>
  text
    .replace(/[’‘]/g, "'")
    .split(/[.!?;\n]+(?=\s|$)/)
    .flatMap((sentence) => partRunOn(sentence.trim()))
    .flatMap((part) => part.split(PARTS))
    .map((part) => part.trim());

/** The parts of a text that share no word with what came back, in order. */
export function leftOut(text: string, heard: string): string[] {
  const known = [...new Set(tellingWords(heard))];
  return partsOf(text).filter((part) => {
    const words = tellingWords(part);
    // One word alone, with no hour or day to it, is only talk.
    const isEnough = words.length > (HAS_WHEN.test(part) ? 0 : 1);
    return (
      isEnough &&
      !isHalfSaid(part) &&
      !IS_WHY.test(part) &&
      !words.some((word) => isIn(word, known))
    );
  });
}
