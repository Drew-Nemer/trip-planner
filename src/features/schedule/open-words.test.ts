import { describe, expect, it } from "vitest";
import { openWords } from "./open-words";

describe("what is open", () => {
  it.each([
    [["look a"], "outfit to choose"],
    [["look a", "look b"], "outfits to choose"],
    [["stay 2027-01-02"], "night to book"],
    [["stay 2027-01-02", "stay 2027-01-03"], "nights to book"],
    [["look a", "stay 2027-01-02"], "to choose"],
  ])("%j is said as %s", (open, words) => {
    expect(openWords(open)).toBe(words);
  });
});
