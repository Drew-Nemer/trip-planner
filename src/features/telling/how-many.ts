/** "Change the sweaters to two", "one more sweater": how many come along. */
import { nameKey } from "@/features/packing/words";
import type { PackingItem } from "@/lib/database.types";
import { thingsCalled } from "./called";
import type { Facts } from "./facts";
import type { Step } from "./steps";

const WORDS = [
  "zero one two three four five six seven eight nine ten eleven twelve".split(
    " ",
  ),
].flat();
const NUMBER = `\\d{1,2}|${WORDS.slice(1).join("|")}`;
const MOST = 99;

const numberIn = (word: string) =>
  /^\d+$/.test(word) ? Number(word) : WORDS.indexOf(word.toLowerCase());

const IS_NUMBER = new RegExp(
  `^(?:(?:only|just|to|be)\\s+)*(${NUMBER})(?: (?:of them|pairs?|in total|instead))*$`,
  "i",
);
/** "Two" and "just 2", and not "2 PM" or "two hours later". */
export function countIn(words: string): number | null {
  const [, number] = words.trim().match(IS_NUMBER) ?? [];
  const count = number ? numberIn(number) : 0;
  return count > 0 ? count : null;
}

/** "Three sweaters", said of the sweaters. */
export function countOf(words: string, name: string): number | null {
  const [, number, thing] =
    words.trim().match(new RegExp(`^(${NUMBER}) (?:pairs? of )?(.+)$`, "i")) ??
    [];
  return number && nameKey(thing) === nameKey(name) ? countIn(number) : null;
}

const ONE_MORE = new RegExp(
  `^(?:(${NUMBER}|an?) (?:more|extra|other)|another|an extra|more)\\s+(?:pairs? of )?(\\S.*)$`,
  "i",
);
/** "Two more sweaters" is sweaters, and two of them on top. */
export function moreIn(words: string): { name: string; more: number } | null {
  const said = words.trim().replace(/^(?:add|pack|bring)\s+/i, "");
  const [, number, name] = said.match(ONE_MORE) ?? [];
  if (!name) return null;
  return {
    name,
    more: number && !/^an?$/i.test(number) ? numberIn(number) : 1,
  };
}

/** Each thing called so, with as many of it as there are to be. */
export function amountsOf(
  name: string,
  { things, me, who }: Pick<Facts, "things" | "me" | "who">,
  toBe: (now: number) => number,
): Step[] {
  const owner = me ?? who ?? undefined;
  const bare = name.replace(/^(?:the|my|our)\s+/i, "");
  return thingsCalled(bare, things, owner).flatMap((item: PackingItem) => {
    const quantity = Math.min(MOST, toBe(item.quantity));
    return quantity === item.quantity ? [] : { do: "amount", item, quantity };
  });
}
