import { SLOTS, type Slot } from "../garments";
import { NONE, wordFor } from "./names";

/**
 * The choices of one look, A first: which pieces she wears in each. A look
 * she has not split up has one.
 */
export type Choices = readonly (readonly string[])[];

export const MOST_CHOICES = 3;
export const letterOf = (choice: number) => "ABC"[choice];

const same = (one: readonly string[], other: readonly string[]) =>
  one.length === other.length && one.every((id) => other.includes(id));

/**
 * Whether what she wore before a swap can stay beside what she wears now.
 * Only a swap asks for it: putting a first scarf on is no choice.
 */
export function canKeepBoth(
  choices: Choices,
  shown: number,
  before: readonly string[] | undefined,
): boolean {
  const now = choices[shown];
  if (!before || !now || choices.length >= MOST_CHOICES) return false;
  return (
    before.some((id) => !now.includes(id)) &&
    now.some((id) => !before.includes(id)) &&
    !choices.some((choice, at) => at !== shown && same(choice, before))
  );
}

/** What she wore before stays where it was; what she wears now comes last. */
export function keepBoth(
  choices: Choices,
  shown: number,
  before: readonly string[],
): Choices {
  return [
    ...choices.map((choice, at) => (at === shown ? before : choice)),
    choices[shown],
  ];
}

/** The letter a piece carries on the rail: none when every choice has it. */
export function choiceOf(
  choices: Choices,
  shown: number,
  pieceId: string,
): number | null {
  const wearing = choices.flatMap((choice, at) =>
    choice.includes(pieceId) ? [at] : [],
  );
  if (wearing.length === 0 || wearing.length === choices.length) return null;
  return wearing.includes(shown) ? shown : wearing[0];
}

// The coat says most about a look, then what is under it, then the rest.
const TELLING: Slot[] = [
  "layer",
  "dress",
  "bottom",
  "top",
  "shoes",
  "bag",
  "accessory",
  "beauty",
  "under",
  "extra",
];

/** A word or two for what sets each choice apart: "Coat", "Cardigan". */
export function choiceNames(
  choices: Choices,
  pieces: readonly { id: string; name: string; slot: Slot }[],
): string[] {
  const piece = new Map(pieces.map((each) => [each.id, each]));
  const slotsOf = (ids: readonly string[]) =>
    new Set(ids.flatMap((id) => piece.get(id)?.slot ?? []));

  return choices.map((choice, at) => {
    const others = choices.filter((_, other) => other !== at);
    const own = choice
      .filter((id) => !others.some((other) => other.includes(id)))
      .flatMap((id) => piece.get(id) ?? []);
    // Not in every choice, when it has nothing all to itself.
    const some = choice
      .filter((id) => !others.every((other) => other.includes(id)))
      .flatMap((id) => piece.get(id) ?? []);
    for (const slot of TELLING) {
      const found = own.find((each) => each.slot === slot);
      if (found) return wordFor(found.name);
    }
    const here = slotsOf(choice);
    const missing = TELLING.find(
      (slot) => !here.has(slot) && others.some((o) => slotsOf(o).has(slot)),
    );
    if (missing) {
      return NONE[missing] === "None"
        ? `No ${SLOTS[missing].toLowerCase()}`
        : NONE[missing];
    }
    const shared = TELLING.flatMap(
      (slot) => some.find((each) => each.slot === slot) ?? [],
    )[0];
    return shared ? wordFor(shared.name) : "The same";
  });
}
