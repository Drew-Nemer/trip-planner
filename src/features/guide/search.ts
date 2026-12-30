import type { Guide } from "./guides";

/** Words that say nothing about what somebody is looking for. */
const FILLERS = new Set(
  (
    "a an and are be been can cant could did do does dont find for from get " +
    "got had has have help how i if im in is it its make me my need of on or " +
    "our please s see should so some t that the their them then there these " +
    "they this those to us want was we what whats when where which who whose " +
    "will with would you your"
  ).split(" "),
);

/**
 * What a match counts for, by where the word stands. In `also` the first word
 * counts as much as one in the title, and each one after it a little less.
 */
const IN_TITLE = 3;
const IN_ALSO = 2;
const IN_SUMMARY = 1;
/** On top, for the very word that was typed and not only its beginning. */
const TO_THE_LETTER = 0.5;

/** “Wi-Fi” is “wifi”, “what’s” is “whats”, and “to do” is one word. */
const wordsOf = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/(?<!how )\bto do(?=s?\b)/g, "todo")
    .replace(/(?<=\p{L})[-'’](?=\p{L})/gu, "")
    .match(/[\p{L}\p{N}]+/gu) ?? [];

/** What a typed word may be without its ending: “moving” is “move”. */
function basesOf(typed: string): string[] {
  const bases: string[] = [];
  for (const ending of ["s", "es", "d", "ed", "ing"]) {
    const base = typed.slice(0, -ending.length);
    if (typed.endsWith(ending) && base.length > 2) bases.push(base, `${base}e`);
  }
  return bases;
}

/** Where `typed` first stands in a text, and whether it is that very word. */
function findIn(text: string, typed: string) {
  const bases = basesOf(typed);
  const words = wordsOf(text);
  const exact = words.indexOf(typed);
  if (exact >= 0) return { at: exact, bonus: TO_THE_LETTER };
  const at = words.findIndex(
    (word) => word.startsWith(typed) || bases.includes(word),
  );
  return at < 0 ? null : { at, bonus: 0 };
}

/** How plainly a guide is about a word: every place it stands in. 0 when it isn't. */
function weigh(guide: Guide, typed: string): number {
  const title = findIn(guide.title, typed);
  const also = findIn(guide.also, typed);
  if (!title && !also) return 0;
  const summary = findIn(guide.summary, typed);
  return (
    (title ? IN_TITLE + title.bonus : 0) +
    (also ? IN_ALSO + also.bonus + 1.5 / (also.at + 1) : 0) +
    (summary ? IN_SUMMARY + summary.bonus : 0)
  );
}

/** The line under a title alone: “One at a time” isn't about the time. */
const weighSummary = (guide: Guide, typed: string): number =>
  findIn(guide.summary, typed) ? 1 : 0;

/** What the steps say mentions most of all. */
const weighSteps = (guide: Guide, typed: string): number =>
  guide.steps.some((step) => findIn(`${step.title} ${step.body}`, typed))
    ? 1
    : 0;

/**
 * The guides that fit what somebody typed, the best one first. Only those
 * that fit the most of its words are listed, so one more word makes the list
 * shorter, and a word nobody knows does no harm. The line under a title counts
 * only when no title and none of the everyday words fit, and what the steps say
 * only after that: they mention too much.
 *
 * Undefined while there is nothing to look for, as in “How do I”.
 */
export function searchGuides(
  typed: string,
  guides: Guide[],
): Guide[] | undefined {
  const words = wordsOf(typed).filter((word) => !FILLERS.has(word));
  if (words.length === 0) return undefined;

  const best = (weighWord: typeof weigh): Guide[] => {
    const fits = guides.map((guide) => {
      const weights = words.map((word) => weighWord(guide, word));
      return {
        guide,
        words: weights.filter((weight) => weight > 0).length,
        weight: weights.reduce((sum, weight) => sum + weight, 0),
      };
    });
    const most = Math.max(1, ...fits.map((fit) => fit.words));
    return fits
      .filter((fit) => fit.words === most)
      .sort((a, b) => b.weight - a.weight)
      .map((fit) => fit.guide);
  };

  for (const weighWord of [weigh, weighSummary, weighSteps]) {
    const found = best(weighWord);
    if (found.length > 0) return found;
  }
  return [];
}
