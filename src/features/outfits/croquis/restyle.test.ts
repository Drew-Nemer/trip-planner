import { describe, expect, it } from "vitest";
import { styledAs } from "./restyle";

const said = (
  name: string,
  slot: "dress" | "top" | "bottom" | "shoes" | "layer",
  words: string,
) => styledAs({ name, slot, look: null }, words)?.name ?? null;

describe("styledAs", () => {
  it.each([
    ["Black dress", "dress", "red", "Red dress"],
    ["Black dress", "dress", "red velvet", "Red velvet dress"],
    ["Black dress", "dress", "a red dress", "Red dress"],
    ["Mom's black turtleneck", "top", "burgundy", "Mom's burgundy turtleneck"],
    ["Black dress", "dress", "long", "Black maxi dress"],
    ["Black dress", "dress", "with long sleeves", "Black long-sleeve dress"],
    ["Black dress", "dress", "a jumpsuit", "Black jumpsuit"],
    ["Black heels", "shoes", "gold", "Gold heels"],
    ["Black heels", "shoes", "ankle boots", "Black ankle boots"],
    ["Navy coat", "layer", "dark green", "Dark green coat"],
    ["Black skirt", "bottom", "leather", "Black leather skirt"],
    ["Grey sweater", "top", "v-neck", "Grey V-neck sweater"],
    ["Leather jacket", "layer", "a blazer", "Leather blazer"],
  ] as const)("makes %s (%s) %s", (name, slot, words, now) => {
    expect(said(name, slot, words)).toBe(now);
  });

  it("does nothing with words that say nothing of a look", () => {
    expect(said("Black dress", "dress", "happy")).toBeNull();
    expect(said("Black dress", "dress", "at 8")).toBeNull();
    expect(said("Black dress", "dress", "black")).toBeNull();
  });
});
