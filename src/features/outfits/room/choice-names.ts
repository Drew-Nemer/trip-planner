import { SLOTS, type Slot } from "../garments";
import { NONE, shortNames, wordFor } from "./names";

/** Which pieces each choice of a look wears, A first. */
type Looks = readonly (readonly string[])[];

/**
 * The choice whose letter a piece carries on the rail, 1 for A: the one on
 * the figure if that has it. None when every choice has the piece.
 */
export function letteredChoice(
  looks: Looks,
  shown: number,
  pieceId: string,
): number | null {
  const wearing = looks.flatMap((look, at) =>
    look.includes(pieceId) ? [at + 1] : [],
  );
  if (wearing.length === 0 || wearing.length === looks.length) return null;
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

/**
 * A word or two for what sets each choice apart: "Coat", "Cardigan". Two that
 * would both be "Trousers" go by what differs: "Wool", "Leather".
 */
export function choiceNames(
  looks: Looks,
  pieces: readonly { id: string; name: string; slot: Slot }[],
): string[] {
  const piece = new Map(pieces.map((each) => [each.id, each]));
  const slotsOf = (ids: readonly string[]) =>
    new Set(ids.flatMap((id) => piece.get(id)?.slot ?? []));

  const names = looks.map((look, at) => {
    const others = looks.filter((_, other) => other !== at);
    const own = look
      .filter((id) => !others.some((other) => other.includes(id)))
      .flatMap((id) => piece.get(id) ?? []);
    // Not in every choice, when it has nothing all to itself.
    const some = look
      .filter((id) => !others.every((other) => other.includes(id)))
      .flatMap((id) => piece.get(id) ?? []);
    for (const slot of TELLING) {
      const found = own.find((each) => each.slot === slot);
      if (found) return found;
    }
    const here = slotsOf(look);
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
    return shared ?? "The same";
  });
  const named = names.filter((name) => typeof name !== "string");
  return names.map((name) => {
    if (typeof name === "string") return name;
    const word = wordFor(name.name);
    const alike = named.filter((other) => wordFor(other.name) === word);
    const isAlone = alike.every(({ id }) => id === name.id);
    return (!isAlone && shortNames(alike).get(name.id)) || word;
  });
}
