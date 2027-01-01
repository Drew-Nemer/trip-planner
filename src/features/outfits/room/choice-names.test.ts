import { describe, expect, it } from "vitest";
import { choiceNames, letteredChoice } from "./choice-names";

const PIECES = [
  { id: "coat", name: "Camel coat", slot: "layer" as const },
  { id: "cardigan", name: "Grey cardigan", slot: "layer" as const },
  { id: "dress", name: "Black slip dress", slot: "dress" as const },
  { id: "top", name: "Black turtleneck", slot: "top" as const },
  { id: "skirt", name: "Plaid skirt", slot: "bottom" as const },
  { id: "bag", name: "Black clutch", slot: "bag" as const },
];
const A = ["coat", "dress", "bag"];
const B = ["cardigan", "dress", "bag"];
const C = ["top", "skirt", "bag"];

describe("telling choices apart", () => {
  const looks = [A, B, C];

  it("says what differs in a word", () => {
    expect(choiceNames(looks, PIECES)).toEqual(["Coat", "Cardigan", "Skirt"]);
  });

  it("tells two of a kind apart, not twice Boots", () => {
    const more = [
      { id: "snow", name: "Black snow boots", slot: "shoes" as const },
      { id: "heeled", name: "Black heeled boots", slot: "shoes" as const },
      { id: "wool", name: "Wool trousers", slot: "bottom" as const },
      { id: "leather", name: "Leather trousers", slot: "bottom" as const },
    ];
    const names = (...ids: string[]) =>
      choiceNames(
        ids.map((id) => [id]),
        [...PIECES, ...more],
      );
    expect(names("snow", "heeled")).toEqual(["Snow boots", "Boots"]);
    expect(names("wool", "leather")).toEqual(["Wool", "Leather"]);
    expect(names("coat", "wool")).toEqual(["Coat", "Trousers"]);
  });

  it("says what is missing when nothing is new", () => {
    expect(choiceNames([A, ["dress", "bag"]], PIECES)).toEqual([
      "Coat",
      "No coat",
    ]);
  });

  it("puts a letter only on pieces that are not in every choice", () => {
    expect(letteredChoice(looks, 2, "coat")).toBe(1);
    expect(letteredChoice(looks, 2, "cardigan")).toBe(2);
    expect(letteredChoice(looks, 2, "bag")).toBeNull();
    // Worn in A and B: the letter of the one on the figure.
    expect(letteredChoice(looks, 2, "dress")).toBe(2);
    expect(letteredChoice(looks, 3, "dress")).toBe(1);
    expect(letteredChoice([A], 1, "coat")).toBeNull();
  });
});
