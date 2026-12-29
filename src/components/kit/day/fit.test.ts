import { describe, expect, it } from "vitest";
import { longestWord } from "./fit";

/** The largest letters, in px, at which the word fits the width. */
const fits = (name: string, width: number) => width / longestWord(name);

describe("longestWord", () => {
  it("goes by the widest word, not the whole name", () => {
    expect(longestWord("Dinner at Breakfast")).toBe(longestWord("Breakfast"));
  });

  it("knows that some letters are wider than others", () => {
    expect(longestWord("Mammoth")).toBeGreaterThan(longestWord("Trellis"));
  });

  it("leaves short names at their full size", () => {
    expect(fits("Lunch", 60)).toBeGreaterThan(13);
    expect(fits("Ski lesson", 60)).toBeGreaterThan(13);
  });

  it("makes Breakfast fit the narrowest card of the path", () => {
    expect(fits("Breakfast", 60)).toBeGreaterThan(11);
    expect(fits("Breakfast", 60)).toBeLessThan(13);
  });

  it("copes with a name of spaces or none", () => {
    expect(longestWord("")).toBe(1);
    expect(longestWord("  ")).toBe(1);
  });
});
