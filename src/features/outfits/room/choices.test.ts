import { describe, expect, it } from "vitest";
import {
  type Choices,
  canKeepBoth,
  choiceNames,
  choiceOf,
  keepBoth,
} from "./choices";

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

describe("keeping both after a swap", () => {
  it("is offered after a swap, not after putting on or taking off", () => {
    expect(canKeepBoth([B], 0, A)).toBe(true);
    expect(canKeepBoth([A], 0, ["dress", "bag"])).toBe(false);
    expect(canKeepBoth([["dress", "bag"]], 0, A)).toBe(false);
    expect(canKeepBoth([A], 0, undefined)).toBe(false);
  });

  it("stops at three, and never makes the same choice twice", () => {
    expect(canKeepBoth([A, B, C], 2, B)).toBe(false);
    expect(canKeepBoth([A, C], 1, A)).toBe(false);
  });

  it("leaves what she wore as A and makes the new one B", () => {
    expect(keepBoth([B], 0, A)).toEqual([A, B]);
  });

  it("adds a third at the end", () => {
    expect(keepBoth([A, C], 1, B)).toEqual([A, B, C]);
  });
});

describe("telling choices apart", () => {
  const choices: Choices = [A, B, C];

  it("says what differs in a word", () => {
    expect(choiceNames(choices, PIECES)).toEqual(["Coat", "Cardigan", "Skirt"]);
  });

  it("says what is missing when nothing is new", () => {
    expect(choiceNames([A, ["dress", "bag"]], PIECES)).toEqual([
      "Coat",
      "No coat",
    ]);
  });

  it("puts a letter only on pieces that are not in every choice", () => {
    expect(choiceOf(choices, 1, "coat")).toBe(0);
    expect(choiceOf(choices, 1, "cardigan")).toBe(1);
    expect(choiceOf(choices, 1, "bag")).toBeNull();
    // Worn in A and B: the letter of the one on the figure.
    expect(choiceOf(choices, 1, "dress")).toBe(1);
    expect(choiceOf(choices, 2, "dress")).toBe(0);
    expect(choiceOf([A], 0, "coat")).toBeNull();
  });
});
