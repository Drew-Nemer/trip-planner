import type { CSSProperties } from "react";

// A long word in a small space should get slightly smaller letters, not lose
// its last one to the next line ("Breakfas-t"). Only the style sheet knows how
// wide the space is, so this tells it how wide the word is.

/** Widths in the app's bold type, for a letter size of 1. */
const WIDTHS: [string, number][] = [
  ["ijlI'.,:;|!", 0.29],
  ["frtJ-/1()", 0.42],
  ["szvxyahnuckeg", 0.62],
  ["ELFTZ", 0.6],
  ["mwMW", 0.95],
  ["CDGHNOQUVA&", 0.8],
];
const ANY_OTHER = 0.68;

const widthOf = (letter: string) =>
  WIDTHS.find(([letters]) => letters.includes(letter))?.[1] ?? ANY_OTHER;

/** How wide the widest word is, for a letter size of 1. */
export function longestWord(name: string): number {
  const words = name
    .split(/\s+/)
    .map((word) => [...word].reduce((sum, one) => sum + widthOf(one), 0));
  return Math.max(1, Math.round(Math.max(...words) * 100) / 100);
}

/** For the element that shows the name. The style sheet reads `--longest`. */
export const fitName = (name: string) =>
  ({ "--longest": longestWord(name) }) as CSSProperties;
