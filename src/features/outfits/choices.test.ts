import { describe, expect, it } from "vitest";
import {
  type Choices,
  choiceLetters,
  isWornIn,
  joinChoices,
  keepBoth,
  type Mark,
  makeFirst,
  pieceIsFor,
  removeChoice,
  shownChoice,
  swapIn,
} from "./choices";

/** `look(2, { dress: null, coat: [1] })`, read back with `worn`. */
function look(
  count: number,
  pieces: Record<string, Mark>,
  chosen: number | null = null,
): Choices {
  return {
    count,
    chosen,
    pieces: Object.entries(pieces).map(([packing_item_id, choices]) => ({
      packing_item_id,
      choices,
    })),
  };
}
const worn = ({ pieces }: Choices) =>
  Object.fromEntries(pieces.map((p) => [p.packing_item_id, p.choices]));

describe("one choice", () => {
  it("swaps as it always has, with nothing marked", () => {
    const after = swapIn(
      look(1, { dress: null, coat: null }),
      1,
      ["coat"],
      ["cardigan"],
    );
    expect(worn(after)).toEqual({ dress: null, cardigan: null });
  });
});

describe("a change in one of several choices", () => {
  it("leaves the others wearing what they wore", () => {
    const after = swapIn(look(3, { dress: null }), 2, ["dress"], ["skirt"]);
    expect(worn(after)).toEqual({ dress: [1, 3], skirt: [2] });
  });

  it("goes back to no mark once every choice wears the piece", () => {
    const after = swapIn(look(2, { dress: [1] }), 2, [], ["dress"]);
    expect(worn(after)).toEqual({ dress: null });
  });

  it("drops a piece that no choice wears any more", () => {
    const after = swapIn(look(2, { dress: null, coat: [2] }), 2, ["coat"], []);
    expect(worn(after)).toEqual({ dress: null });
  });

  it("applies to every choice when none is named", () => {
    const before = look(3, { dress: null, coat: [1, 2] });
    expect(worn(swapIn(before, null, ["coat"], ["hat"]))).toEqual({
      dress: null,
      hat: null,
    });
  });

  it("keeps a piece that is both taken off and put on", () => {
    const after = swapIn(look(1, { dress: null }), 1, ["dress"], ["dress"]);
    expect(worn(after)).toEqual({ dress: null });
  });
});

describe("keeping both after a swap", () => {
  it("gives A its coat back and makes the cardigan B", () => {
    const before = look(1, { dress: null, coat: null });
    const swapped = swapIn(before, 1, ["coat"], ["cardigan"]);
    const after = keepBoth(swapped, 1, ["coat"], ["cardigan"]);
    expect(after.count).toBe(2);
    expect(worn(after)).toEqual({ dress: null, coat: [1], cardigan: [2] });
  });

  it("makes C from B, with a whole other look", () => {
    const before = look(2, { shoes: null, dress: null, cardigan: [2] });
    const off = ["dress", "cardigan"];
    const on = ["skirt", "turtleneck"];
    const after = keepBoth(swapIn(before, 2, off, on), 2, off, on);
    expect(after.count).toBe(3);
    expect(worn(after)).toEqual({
      shoes: null,
      dress: [1, 2],
      cardigan: [2],
      skirt: [3],
      turtleneck: [3],
    });
  });

  it("works when a piece only came off", () => {
    const swapped = swapIn(
      look(1, { dress: null, coat: null }),
      1,
      ["coat"],
      [],
    );
    expect(worn(keepBoth(swapped, 1, ["coat"], []))).toEqual({
      dress: null,
      coat: [1],
    });
  });

  it("stops at three", () => {
    const full = look(3, { dress: null });
    expect(keepBoth(full, 1, [], ["hat"])).toBe(full);
  });
});

describe("putting the choices in another order", () => {
  it("makes C the first and moves the others along", () => {
    const after = makeFirst(
      look(3, { coat: [1], cardigan: [2], skirt: [3], dress: [1, 2] }, 3),
      3,
    );
    expect(worn(after)).toEqual({
      coat: [2],
      cardigan: [3],
      skirt: [1],
      dress: [2, 3],
    });
  });

  it("lets the new A count, whatever was picked before", () => {
    const after = makeFirst(look(2, { coat: [1], cardigan: [2] }, 1), 2);
    expect(shownChoice({ choice_count: 2, chosen_choice: after.chosen })).toBe(
      1,
    );
  });
});

describe("removing a choice", () => {
  it("leaves no mark behind for one that is gone", () => {
    const after = removeChoice(
      look(3, { coat: [1], cardigan: [2], skirt: [3], dress: [1, 2] }, 2),
      3,
    );
    expect(after).toMatchObject({ count: 2, chosen: 2 });
    expect(worn(after)).toEqual({ coat: [1], cardigan: [2], dress: null });
  });

  it("closes the gap and forgets a pick that is gone", () => {
    const after = removeChoice(
      look(3, { coat: [1], cardigan: [2], skirt: [3] }, 2),
      2,
    );
    expect(after.chosen).toBeNull();
    expect(worn(after)).toEqual({ coat: [1], skirt: [2] });
  });

  it("goes back to an ordinary outfit at one", () => {
    const after = removeChoice(
      look(2, { dress: null, coat: [1], cardigan: [2] }, 1),
      2,
    );
    expect(after).toMatchObject({ count: 1, chosen: null });
    expect(worn(after)).toEqual({ dress: null, coat: null });
  });

  it("never removes the last one", () => {
    const one = look(1, { dress: null });
    expect(removeChoice(one, 1)).toBe(one);
  });
});

describe("saying which choice", () => {
  it("shows the one picked, else A", () => {
    expect(shownChoice({ choice_count: 3, chosen_choice: 2 })).toBe(2);
    expect(shownChoice({ choice_count: 3, chosen_choice: null })).toBe(1);
    expect(shownChoice({ choice_count: 1, chosen_choice: 2 })).toBe(1);
  });

  it("names only the choices a piece is not in all of", () => {
    expect(pieceIsFor("Dinner", null)).toBe("Dinner");
    expect(pieceIsFor("Dinner", [3])).toBe("Dinner C");
    expect(pieceIsFor("Dinner", [1, 2])).toBe("Dinner A and B");
    expect(choiceLetters(null)).toBeNull();
    expect(isWornIn(null, 2)).toBe(true);
    expect(isWornIn([1, 3], 2)).toBe(false);
  });
});

describe("one look made a choice of another", () => {
  it("comes after the choices that are there", () => {
    const after = joinChoices(
      look(1, { dress: null, coat: null }),
      look(1, { jeans: null, coat: null }),
    );
    expect(after.count).toBe(2);
    expect(worn(after)).toEqual({ dress: [1], coat: null, jeans: [2] });
  });

  it("brings its own choices along", () => {
    const after = joinChoices(
      look(1, { coat: null }),
      look(2, { coat: [2], jeans: null }),
    );
    expect(worn(after)).toEqual({ coat: [1, 3], jeans: [2, 3] });
  });

  it("leaves the one picked for the day as it was", () => {
    const two = look(2, { dress: [1], skirt: [2] }, 2);
    expect(joinChoices(two, look(1, { jeans: null })).chosen).toBe(2);
  });
});
