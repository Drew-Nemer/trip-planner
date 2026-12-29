/** The words a short name can't end with: "Wander the". */
const JOINING =
  /^(?:the|a|an|of|in|at|on|to|for|with|and|&|by|from|then|or|my|our)$/i;

/**
 * A name someone typed, short enough to stand next to another one: as many
 * of its first words as fit, never a part of one. "Wander the market" is
 * "Wander", and "Twelve seats, then jazz" is "Twelve seats".
 */
export function inShort(name: string, most: number): string {
  const all = name.trim();
  if (all.length <= most) return all;
  const words: string[] = [];
  for (const word of all.split(/\s+/)) {
    if ([...words, word].join(" ").replace(/[,;:.]+$/, "").length > most) break;
    words.push(word);
    if (/[,;:]$/.test(word)) break;
  }
  while (words.length > 1 && JOINING.test(words[words.length - 1])) words.pop();
  // One very long word has nowhere to break.
  if (words.length === 0) return `${all.slice(0, most - 1)}…`;
  return words.join(" ").replace(/[,;:.]+$/, "");
}
