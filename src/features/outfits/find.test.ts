import { describe, expect, it } from "vitest";
import { finds, plainColor, wornElsewhere } from "./find";
import type { OutfitView } from "./queries";

const turtleneck = { name: "Black turtleneck", slot: "top" } as const;
const boots = { name: "Brown leather ankle boots", slot: "shoes" } as const;

describe("finds", () => {
  it.each([
    ["", turtleneck],
    ["bl turt", turtleneck],
    ["TURTLENECK black", turtleneck],
    ["boot", boots],
    ["boots", boots],
    ["shoes", boots],
  ])("“%s” finds it", (typed, piece) => {
    expect(finds(piece, typed)).toBe(true);
  });

  it.each([
    ["red", turtleneck],
    ["black boots", boots],
    ["neck", turtleneck],
  ])("“%s” does not", (typed, piece) => {
    expect(finds(piece, typed)).toBe(false);
  });

  it("finds a piece by the color it was changed to", () => {
    const changed = { ...turtleneck, look: { color: "#1f4fa3" } };
    expect(finds(changed, "blue")).toBe(true);
  });

  it("finds one with a name of its own by what it is, too", () => {
    const own = { ...turtleneck, name: "The good one" };
    expect(finds({ ...own, look: { is: turtleneck.name } }, "turtl")).toBe(
      true,
    );
    expect(finds(own, "good")).toBe(true);
  });
});

describe("plainColor", () => {
  it.each([
    ["#000000", "black"],
    ["#ffffff", "white"],
    ["#808080", "grey gray"],
    ["#b98a55", "brown"],
    ["#c62828", "red"],
    ["#f4b6c8", "pink"],
    ["#2e7d32", "green"],
    ["#1f4fa3", "blue"],
  ])("%s is %s", (hex, word) => {
    expect(plainColor(hex)).toBe(word);
  });
});

describe("wornElsewhere", () => {
  const look = (id: string, day: string | null, ...pieces: string[]) =>
    ({
      id,
      name: id,
      day,
      plans: [],
      pieces: pieces.map((piece) => ({ id: piece })),
    }) as unknown as OutfitView;

  it("says each day once, in the trip's order, without this look", () => {
    const looks = [
      look("ski", "2027-01-01", "coat", "boots"),
      look("dinner", "2027-01-02", "coat", "dress"),
      look("late", "2027-01-02", "coat"),
      look("spare", null, "boots"),
    ];
    expect(wornElsewhere({ id: "ski" }, looks)).toEqual({
      coat: ["Sat"],
      dress: ["Sat"],
      boots: ["spare"],
    });
  });
});
