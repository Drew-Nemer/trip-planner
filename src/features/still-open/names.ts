/** Whether a plan and a confirmation speak of the same thing, by their names. */

/** What says when, how or what kind, and not which one. */
const GENERAL = new Set(
  (
    "a an and at by for from in into near of on or our the to with my we some somewhere place spot time " +
    "breakfast brunch lunch dinner supper drink drinks meal food eat eating out bite table reservation reservations booking bookings ticket tickets " +
    "restaurant cafe coffee bar pub bistro diner grill tavern cute cozy nice good fun local favorite " +
    "morning afternoon evening night day tonight trip tour tours lesson lessons class rental rentals visit session " +
    "book booked maybe confirmed guided private group adult adults person people"
  ).split(" "),
);

const plain = (words: string) =>
  words
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** "Snowmobiling" and "snowmobiles" are one word here: "snowmobil". */
const stem = (word: string) =>
  word.length > 4 ? word.replace(/(?:ing|ers?|es?|s)$/, "") : word;

/** The words of a name that say which one it is. */
export function tellingWords(name: string): string[] {
  return plain(name)
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !GENERAL.has(word))
    .map(stem);
}

const isSameWord = (one: string, other: string) =>
  one === other ||
  (Math.min(one.length, other.length) >= 4 &&
    (one.startsWith(other) || other.startsWith(one)));

/** "Ski lesson" and "Beginner ski class" share a word that counts. */
export function shareAWord(one: string, other: string): boolean {
  const others = tellingWords(other);
  return tellingWords(one).some((word) =>
    others.some((also) => isSameWord(word, also)),
  );
}

/** "Dinner", or "Dinner at a cute pub": it doesn't say where. */
export const isGeneral = (name: string) => tellingWords(name).length === 0;
