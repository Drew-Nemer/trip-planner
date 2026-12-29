import { fileItem } from "../words";

/** "Flip-flops" and "flip flops" are the same thing. */
export const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[-\s]+/g, " ")
    .trim();

/** "Blue shampoo and soap for the gym" is a blue shampoo and a soap. */
const thingsIn = (name: string) =>
  plain(name)
    .split(/ ?[,&+/] ?| and /)
    .map((part) => part.split(/ (?:for|with|from|in) | ?\(/)[0].trim());

const patterns = new Map<string, RegExp>();

/**
 * Whether a name on the list is one of these things. What a name ends in says
 * what it is: a "travel toothbrush" is a toothbrush, and a "toothbrush
 * charger" is not.
 */
export function isOneOf(words: readonly string[], name: string): boolean {
  if (words.length === 0) return false;
  const key = words.join("|");
  let pattern = patterns.get(key);
  if (!pattern) {
    // Without its plural s, so that "Socks" also knows a sock.
    const stems = words.map((word) => plain(word).replace(/(?<!s)s$/, ""));
    pattern = new RegExp(`(?:^| )(?:${stems.join("|")})(?:s|es)?$`);
    patterns.set(key, pattern);
  }
  return thingsIn(name).some((part) => pattern.test(part));
}

/** Where a thing is filed: its category, and "category/kind" as in `words.ts`. */
export function filedUnder(name: string): { category: string; kind: string } {
  const { category, kind } = fileItem(name);
  return { category, kind: `${category}/${kind}` };
}
