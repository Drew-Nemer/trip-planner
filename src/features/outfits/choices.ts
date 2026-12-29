/**
 * An outfit can have up to three choices, A, B and C: the same look with
 * another jacket, or a different look altogether. It stays one outfit with
 * one list of pieces. Each piece carries a mark that says which choices it is
 * worn in, so a piece shared by all of them is packed, and counted, once.
 *
 * A mark is a sorted list of choice numbers, 1 for A. A piece worn in every
 * choice always has no mark at all, so there is only one way to say it.
 *
 * Nothing here reads or saves. The save steps are in `actions.ts`.
 */

export type Mark = number[] | null;

/** One piece's place in an outfit: what a choice changes. */
export type MarkedPiece = { packing_item_id: string; choices: Mark };

/** Everything about an outfit's choices, and enough to put them back. */
export type Choices = {
  /** How many there are, from 1 to 3. */
  count: number;
  /** The one picked for the day. Until one is, A counts. */
  chosen: number | null;
  pieces: MarkedPiece[];
};

export const MAX_CHOICES = 3;
export const CHOICE_LETTERS = ["A", "B", "C"] as const;

const numbers = (count: number) =>
  Array.from({ length: count }, (_, index) => index + 1);

/** The choice to show where only one can be: the one picked, else A. */
export function shownChoice(outfit: {
  chosen_choice?: number | null;
  choice_count?: number;
}): number {
  const picked = outfit.chosen_choice ?? 1;
  return picked <= (outfit.choice_count ?? 1) ? picked : 1;
}

export function isWornIn(mark: Mark | undefined, choice: number): boolean {
  return mark == null || mark.includes(choice);
}

/** The pieces each choice wears, A first. */
export function wornInEach(look: Choices): string[][] {
  return numbers(look.count).map((choice) =>
    look.pieces
      .filter((piece) => isWornIn(piece.choices, choice))
      .map((piece) => piece.packing_item_id),
  );
}

/** Every choice, in one form: sorted, in range, and nothing for "in all". */
function tidy(worn: number[], count: number): Mark {
  const kept = numbers(count).filter((choice) => worn.includes(choice));
  return kept.length === count ? null : kept;
}

const wornIn = (mark: Mark, count: number) => mark ?? numbers(count);

/** Drops the pieces that no choice wears any more. */
const stillWorn = (pieces: MarkedPiece[]) =>
  pieces.filter(({ choices }) => choices === null || choices.length > 0);

/**
 * Takes pieces off one choice and puts others on it. The other choices keep
 * what they wear, and a new piece belongs to this choice alone. With no
 * choice named, it happens in all of them.
 */
export function swapIn(
  look: Choices,
  choice: number | null,
  off: string[],
  on: string[],
): Choices {
  const { count } = look;
  const here = choice === null ? numbers(count) : [choice];
  const pieces = look.pieces.map((piece) => {
    const worn = wornIn(piece.choices, count);
    if (on.includes(piece.packing_item_id)) {
      return { ...piece, choices: tidy([...worn, ...here], count) };
    }
    if (off.includes(piece.packing_item_id)) {
      return {
        ...piece,
        choices: tidy(
          worn.filter((other) => !here.includes(other)),
          count,
        ),
      };
    }
    return piece;
  });
  const known = new Set(pieces.map((piece) => piece.packing_item_id));
  const added = [...new Set(on)]
    .filter((itemId) => !known.has(itemId))
    .map((itemId) => ({
      packing_item_id: itemId,
      choices: tidy(here, count),
    }));
  return { ...look, pieces: stillWorn([...pieces, ...added]) };
}

/**
 * "Keep both", after a swap: the choice on screen goes back to what it was
 * before the swap, and the swapped look becomes the next choice.
 */
export function keepBoth(
  look: Choices,
  choice: number,
  off: string[],
  on: string[],
): Choices {
  if (look.count >= MAX_CHOICES) return look;
  const count = look.count + 1;
  // The new choice starts as a copy of the one on screen, swap included.
  const copied = look.pieces.map((piece) => {
    const worn = wornIn(piece.choices, look.count);
    return {
      ...piece,
      choices: tidy(worn.includes(choice) ? [...worn, count] : worn, count),
    };
  });
  // Then the swap is taken back where it was made.
  return swapIn({ ...look, count, pieces: copied }, choice, on, off);
}

/** Moves every choice to a new number, and the one picked along with it. */
function renumber(look: Choices, order: number[]): Choices {
  const count = order.length;
  const moved = (choice: number) => order.indexOf(choice) + 1;
  const pieces = look.pieces.map((piece) => ({
    ...piece,
    choices: tidy(
      wornIn(piece.choices, look.count).map(moved).filter(Boolean),
      count,
    ),
  }));
  const chosen = look.chosen === null ? 0 : moved(look.chosen);
  return {
    count,
    chosen: count > 1 && chosen > 0 ? chosen : null,
    pieces: stillWorn(pieces),
  };
}

/**
 * "Make this A": it goes first and counts from now on, and the others keep
 * their order after it.
 */
export function makeFirst(look: Choices, choice: number): Choices {
  const others = numbers(look.count).filter((other) => other !== choice);
  return { ...renumber(look, [choice, ...others]), chosen: null };
}

/**
 * Takes a choice away. Pieces that only it wore leave the outfit and stay on
 * the packing list, as when a piece is taken off. The last one cannot go.
 */
export function removeChoice(look: Choices, choice: number): Choices {
  if (look.count <= 1) return look;
  return renumber(
    look,
    numbers(look.count).filter((other) => other !== choice),
  );
}

/** "B", or "A and B": the choices a piece is worn in, or null for all. */
export function choiceLetters(mark: Mark | undefined): string | null {
  if (mark == null || mark.length === 0) return null;
  return mark.map((choice) => CHOICE_LETTERS[choice - 1]).join(" and ");
}

/**
 * What a piece is for, in words: "Dinner" when every choice wears it, and
 * "Dinner C" or "Dinner A and B" when only some do.
 */
export function pieceIsFor(name: string, mark: Mark | undefined): string {
  const letters = choiceLetters(mark);
  return letters ? `${name} ${letters}` : name;
}

/**
 * "Make it choice B": the choices of another outfit come after the ones here.
 * A piece both wear is one piece, worn in the choices of both.
 */
export function joinChoices(look: Choices, other: Choices): Choices {
  const count = look.count + other.count;
  const worn = new Map<string, number[]>();
  const put = ({ count: own, pieces }: Choices, after: number) => {
    for (const { packing_item_id, choices } of pieces) {
      const here = wornIn(choices, own).map((choice) => choice + after);
      worn.set(packing_item_id, [
        ...(worn.get(packing_item_id) ?? []),
        ...here,
      ]);
    }
  };
  put(look, 0);
  put(other, look.count);
  return {
    count,
    chosen: look.chosen,
    pieces: [...worn].map(([packing_item_id, choices]) => ({
      packing_item_id,
      choices: tidy(choices, count),
    })),
  };
}
