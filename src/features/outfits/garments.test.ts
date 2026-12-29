import { describe, expect, it } from "vitest";
import { PACKING_KINDS } from "@/features/packing/words";
import { guessGarments, slotByName, slotFor } from "./garments";

/** Packing knows these, but nothing about them says where they are worn. */
const NOT_WORN = new Set([
  "insole",
  "lens cloth",
  "lens wipe",
  "umbrella",
  "workout",
  "activewear",
  "gym clothes",
]);

describe("the words Packing knows for clothes", () => {
  const worn = PACKING_KINDS.filter(({ category }) =>
    ["clothing", "shoes", "accessories"].includes(category),
  );

  it.each(
    worn.flatMap(({ words }) => words).filter((word) => !NOT_WORN.has(word)),
  )("%s has a place on the figure", (word) => {
    expect(slotByName(word)).not.toBeNull();
  });

  it.each(
    worn.flatMap(({ key, words }) => (key === "dresses" ? words : [])),
  )("%s is worn as a dress", (word) => {
    expect(slotByName(word)).toBe("dress");
  });
});

describe("one word for a whole piece", () => {
  it.each([
    "Yellow sundress",
    "Linen shirtdress",
    "Black minidress",
    "Navy one-piece swimsuit",
    "Denim overalls",
    "Red ballgown",
  ])("%s covers her from top to bottom", (name) => {
    expect(slotFor({ name, category: "clothing" })).toBe("dress");
  });

  it("leaves words alone that only end the same", () => {
    expect(slotByName("Feather headdress")).toBeNull();
    expect(slotByName("Address labels")).toBeNull();
    expect(slotByName("Dress shirt")).toBe("top");
  });
});

describe("guesses while typing a piece", () => {
  it("offers names that start so first, then a later word", () => {
    expect(guessGarments("tur")).toEqual(["Turtleneck"]);
    expect(guessGarments("Leather")).toEqual([
      "Leather jacket",
      "Leather pants",
      "Leather gloves",
    ]);
    expect(guessGarments("skirt").at(0)).toBe("Skirt set");
    expect(guessGarments("skirt")).toContain("Mini skirt");
  });

  it("stays quiet for one letter, and once the whole name is there", () => {
    expect(guessGarments("t")).toEqual([]);
    expect(guessGarments("Turtleneck ")).toEqual([]);
  });
});
