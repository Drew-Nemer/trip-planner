/**
 * A phone that takes dictation goes on writing after a tap: it ends the
 * sentence with a dot, turns a letter into a capital, or puts the same words
 * back into a line that was just emptied.
 */
const bare = (text: string) =>
  text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** The same words, whatever dots, spaces and capitals came with them. */
export const isSameWords = (one: string, other: string) =>
  bare(one) === bare(other);

/** The same words, and more of them. */
export const goesOn = (from: string, to: string) =>
  bare(to).startsWith(bare(from));
