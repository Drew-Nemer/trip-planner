import { describe, expect, it } from "vitest";
import { slotByName } from "./garments";
import { apart, typedPieces } from "./sets";

describe("apart", () => {
  it.each([
    ["Navy suit", ["Navy suit jacket", "Navy suit trousers"]],
    [
      "Navy pinstripe suit",
      ["Navy pinstripe suit jacket", "Navy pinstripe suit trousers"],
    ],
    [
      "Grey three-piece suit",
      ["Grey suit jacket", "Grey waistcoat", "Grey suit trousers"],
    ],
    ["White pantsuit", ["White suit jacket", "White suit trousers"]],
    ["Pink skirt suit", ["Pink suit jacket", "Pink suit skirt"]],
    ["Tuxedo", ["Tuxedo jacket", "Tuxedo trousers"]],
    ["Green tracksuit", ["Green track jacket", "Green track pants"]],
    ["Grey sweatsuit", ["Grey sweatshirt", "Grey sweatpants"]],
    ["Cream knit skirt set", ["Cream knit top", "Cream knit skirt"]],
    ["Beige linen trouser set", ["Beige linen top", "Beige linen trousers"]],
    ["Grey lounge set", ["Grey lounge top", "Grey lounge pants"]],
    [
      "Pink satin pajama set",
      ["Pink satin pajama top", "Pink satin pajama pants"],
    ],
    ["Short pajama set", ["Pajama top", "Pajama shorts"]],
    ["Black lace lingerie set", ["Black lace bra", "Black lace briefs"]],
    ["Black workout set", ["Black sports bra", "Black leggings"]],
    ["Blue matching set", ["Blue matching top", "Blue matching pants"]],
  ])("%s is worn in pieces", (name, pieces) => {
    expect(apart(name)).toEqual(pieces);
    for (const piece of pieces) expect(slotByName(piece), piece).not.toBeNull();
  });

  it.each([
    "Red swimsuit",
    "Bathing suit",
    "Black jumpsuit",
    "Snowsuit",
    "Ski suit",
    "Wetsuit",
    "White bodysuit",
    "Navy suit jacket",
    "Suit trousers",
    "Suitcase",
    "Suit bag",
    "Tuxedo shirt",
    "Pajamas",
    "Red bikini",
    "Makeup set",
    "Black dress",
  ])("%s stays one thing", (name) => {
    expect(apart(name)).toEqual([name]);
  });
});

describe("typedPieces", () => {
  it("reads several pieces in one line, and a suit as its own", () => {
    expect(typedPieces("navy suit, white tee; 2 black tights", [])).toEqual([
      "Navy suit jacket",
      "Navy suit trousers",
      "White tee",
      "Black tights",
    ]);
  });

  it("leaves what is in the closet as it is called there", () => {
    expect(typedPieces("navy suit", [{ name: "Navy Suit" }])).toEqual([
      "Navy suit",
    ]);
  });

  it("is nothing when nothing was typed", () => {
    expect(typedPieces(" , ", [])).toEqual([]);
  });
});
