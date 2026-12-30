/**
 * "Flat iron, lipstick and moisturizer" names what to bring, though nobody
 * said "pack". Typed where a plan could be, it would become one plan by that
 * long name.
 */
import { guessActivityCategory } from "@/features/itinerary/quick-add";
import { parseQuickAdd } from "@/features/packing/quick-add";
import { fileItem, isDescribedName } from "@/features/packing/words";
import { hasTickets } from "./spoken";
import { HAPPENS } from "./take-home";

/** Alone, these are something to do or a paper to get, as much as to bring. */
const COULD_BE_A_PLAN = new Set(["gear", "documents"]);
const IS_DOING = /^(?:workouts?|nails?|hair|makeup|hoops?|souvenirs?|gifts?)$/i;

const mayBeAPlan = (name: string) =>
  COULD_BE_A_PLAN.has(fileItem(name).category) || IS_DOING.test(name.trim());

/** What is worn may be for the plan told right before it. */
const WORN = new Set(["clothing", "shoes", "accessories"]);

export type Things = { isAllWorn: boolean };

/** More of them than that, and it is no list of things she would bring. */
const MOST_UNKNOWN = 2;
const LONG_NAME = 4;

/**
 * "Boots, a zorbtron and a scarf": a list of things with one in it that nobody
 * knows. That one is asked about, and never taken for the nearest thing known.
 */
export function mostlyThings(
  text: string,
): { known: string[]; unknown: string[] } | null {
  if (/\d\s*[ap]\.?m\b|\bat \d|\?/i.test(text)) return null;
  const names = parseQuickAdd(text).map(({ name, quantity }) =>
    quantity > 1 ? `${quantity} ${name}` : name,
  );
  const known = names.filter(isDescribedName);
  const unknown = names.filter((name) => !isDescribedName(name));
  const isOdd = (name: string) =>
    !/^(?:no|yes|wait|okay|ok|so|sorry|then|and|also)\b/i.test(name) &&
    name.split(/\s+/).length <= LONG_NAME &&
    !HAPPENS.test(name) &&
    guessActivityCategory(name) === "activity";
  return unknown.length > 0 &&
    unknown.length <= MOST_UNKNOWN &&
    known.length > 0 &&
    !known.every(mayBeAPlan) &&
    unknown.every(isOdd)
    ? { known, unknown }
    : null;
}

/** Each day some of them, or somewhere she is going anyway. */
const FOR_IT_ALL =
  /^(?:each|every|all|\d+|two|three|four|(?:the|my|our) (?!show|movies?|concert|game)\S+)\b/i;
/** "Snacks for the drive" are snacks, and "enough socks for 3 days" are socks. */
function withoutWhatFor(name: string): string {
  const [thing, whatFor] = name.split(/\s+for\s+(.+)$/i);
  const bare = thing.replace(/^(?:enough|plenty of|lots of)\s+/i, "");
  return FOR_IT_ALL.test(whatFor ?? "") && !IS_DOING.test(bare) ? bare : name;
}

/** Null unless every word of it names something that goes in a bag. */
export function onlyThings(text: string): Things | null {
  if (/\d\s*[ap]\.?m\b|\bat \d|\?/i.test(text)) return null;
  // Tickets go in a bag as well, but not the show they are for.
  if (hasTickets(text)) return null;
  const things = parseQuickAdd(text);
  if (things.length === 0) return null;
  const names = things.map(({ name }) => withoutWhatFor(name));
  if (!names.every(isDescribedName)) return null;
  const saysWhatFor = names[0] !== things[0].name;
  if (things.length === 1 && !saysWhatFor && mayBeAPlan(names[0])) return null;
  // "Hair and makeup" is an hour in front of the mirror.
  if (things.every(({ name }) => IS_DOING.test(name.trim()))) return null;
  return {
    isAllWorn: things.every(({ name }) => WORN.has(fileItem(name).category)),
  };
}
