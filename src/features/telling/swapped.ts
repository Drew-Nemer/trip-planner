/**
 * "Swap the sandals and the loafers", "take off the sandals and put on the
 * loafers for the show": one thing comes off a look and another goes on. Heard
 * in two halves, only one of them would be done.
 */
import { type SaidSo, STARTS, type Turned, turnedBy } from "./turned";
import { isWorn } from "./worn-words";

const SOME = "((?:(?!\\b(?:off|on)\\b)[^.;!?\\n])+?)";
/** What it is for, before it or after it: "for dinner", "on Friday". */
const FIRST = "(?:((?:for|on|at) [^,.;!?\\n]+?),? )?";
const LAST =
  "(?:,? (?:instead|please))?(?:,? ((?:for|to|on|at) [^.;!?\\n]+?))?";
const ENDS = "(?:,? (?:instead|please))?(?=\\s*(?:[.;!?\\n]|$))";
const SWAP = "(?:swap|switch|trade|exchange)(?: out| around| over)?";
const TAKE_OFF = `(?:(?:take|leave) off ${SOME}|(?:take|leave) ${SOME} off|(?:lose|drop|remove|skip) ${SOME})`;
const PUT_ON = `(?:(?:put|throw|try) on ${SOME}|(?:put|throw) ${SOME} on|(?:add|wear) ${SOME})`;
const THEN = "(?:,? (?:and |then |and then )?)";
const said = (words: string) => new RegExp(`${STARTS}${words}`, "gi");

const BETWEEN = /\s*,\s*(?:and\s+)?|\s+and\s+/i;
const areWorn = (words: string) =>
  words
    .trim()
    .split(BETWEEN)
    .every((one) => isWorn(one.replace(/^(?:the|my|her|his|our|an?)\s+/i, "")));
/** "Drop the bags", "switch the hat to the tote": carried, and not worn. */
const IS_BAG =
  /\b(?:bags?|totes?|suitcases?|luggage|carry-?ons?|backpacks?|duffels?)$/i;

/** One instead of the other, where both are something to wear. */
function insteadOf(
  first: string | undefined,
  off: string,
  on: string,
  last?: string,
) {
  if (!areWorn(off) || !areWorn(on)) return null;
  if (IS_BAG.test(off.trim()) || IS_BAG.test(on.trim())) return null;
  // "Swap the hat and the scarf for the beret": three, and no plan.
  if (last && areWorn(last.replace(/^\w+ /, ""))) return null;
  const what = last || first;
  return `wearing ${on.trim()} instead of ${off.trim()}${what ? ` ${what}` : ""}`;
}

/** Whether something is part of a look as it is now. */
export type IsOn = (piece: string) => boolean;

function ways(isOn: IsOn): SaidSo[] {
  const swap = (first: string, one: string, other: string, last: string) =>
    // Whichever is in a look now is the one that comes off.
    !isOn(one) && isOn(other)
      ? insteadOf(first, other, one, last)
      : insteadOf(first, one, other, last);
  return [
    [said(`${FIRST}${SWAP} ${SOME} (?:for|with) ${SOME}${LAST}${ENDS}`), swap],
    [said(`${FIRST}${SWAP} ${SOME} and ${SOME}${LAST}${ENDS}`), swap],
    [
      said(
        `${FIRST}(?:swap|switch|change) ${SOME} to ((?:the|my|her) [^.;!?\\n]+?)${LAST}${ENDS}`,
      ),
      insteadOf,
    ],
    [
      said(`${FIRST}${TAKE_OFF}${THEN}${PUT_ON}${LAST}${ENDS}`),
      (first, a, b, c, d, e, f, last) =>
        insteadOf(first, a ?? b ?? c, d ?? e ?? f, last),
    ],
    [
      said(`${FIRST}${PUT_ON}${THEN}${TAKE_OFF}${LAST}${ENDS}`),
      (first, a, b, c, d, e, f, last) =>
        insteadOf(first, d ?? e ?? f, a ?? b ?? c, last),
    ],
  ];
}

/** One thing for another, said as what is worn and what it is instead of. */
export const withSwaps = (text: string, isOn: IsOn = () => false): Turned =>
  turnedBy(text, ways(isOn));
