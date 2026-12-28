import { describe, expect, it } from "vitest";
import {
  bagLabel,
  choiceLabel,
  countLabel,
  hangerLabel,
  lookLabel,
  pieceLabel,
  stopLabel,
  thingLabel,
} from "./labels";

describe("what the day screen's pictures are called", () => {
  it("names a stop with its time, and nothing else when nothing is open", () => {
    expect(stopLabel({ name: "Breakfast", time: "8:00" })).toBe(
      "Breakfast, 8:00",
    );
    expect(stopLabel({ name: "Dinner" })).toBe("Dinner");
    expect(stopLabel({ name: "Dinner", toPack: 0 })).toBe("Dinner");
  });

  it("says what is undecided and what is left to pack", () => {
    expect(
      stopLabel({ name: "Lunch", time: "1:00", maybe: true, toPack: 2 }),
    ).toBe("Lunch, 1:00, not decided yet, 2 still to pack");
  });

  it("stops asking for things to be packed once a stop is done", () => {
    expect(
      stopLabel({ name: "Ski", time: "9:30", done: true, toPack: 1 }),
    ).toBe("Ski, 9:30, done");
  });

  it("says nothing about packing for a piece nobody tracks", () => {
    expect(pieceLabel("Sleek bun")).toBe("Sleek bun");
    expect(pieceLabel("Camel coat", true)).toBe("Camel coat, packed");
    expect(pieceLabel("Gold necklace", false)).toBe(
      "Gold necklace, still to pack",
    );
  });

  it("counts the bag, and has words for empty and full", () => {
    expect(bagLabel(9, 14)).toBe("Your bag, 9 of 14 packed");
    expect(bagLabel(14, 14)).toBe("Your bag, all 14 packed");
    expect(bagLabel(0, 0)).toBe("Your bag, nothing in it yet");
    expect(bagLabel(4, 6, "Tote")).toBe("Tote, 4 of 6 packed");
  });

  it("says which way the ticks are for on the way home", () => {
    expect(countLabel(9, 14)).toBe("9 of 14 packed");
    expect(countLabel(4, 14, "to go home")).toBe("4 of 14 packed to go home");
    expect(countLabel(14, 14, "to go home")).toBe("All 14 packed to go home");
    expect(countLabel(0, 0)).toBe("Nothing to pack yet");
  });

  it("names a waiting thing with the look that needs it", () => {
    expect(thingLabel("Necklace", "Dinner")).toBe(
      "Necklace, still to pack, for Dinner",
    );
    expect(thingLabel("Pills")).toBe("Pills, still to pack");
    expect(lookLabel("Dinner", 1)).toBe("Dinner, 1 to pack");
    expect(lookLabel("Ski", 0)).toBe("Ski, all packed");
  });

  it("names a hanger and a choice of a look", () => {
    expect(hangerLabel("Camel wool coat")).toBe("Camel wool coat");
    expect(hangerLabel("Camel wool coat", "A")).toBe(
      "Camel wool coat, choice A",
    );
    expect(choiceLabel("B", "Cardigan", 0)).toBe("B, Cardigan, all packed");
    expect(choiceLabel("C", "Skirt", 2)).toBe("C, Skirt, 2 to pack");
    expect(choiceLabel("C", "Skirt")).toBe("C, Skirt");
  });
});
