import { describe, expect, it } from "vitest";
import { flip, letGo, slotAt, ZONES } from "./rack";

const [head, topHalf, legs] = ZONES;
const rack = [{ id: "a" }, { id: "b" }, { id: "c" }];

describe("slotAt", () => {
  const all = new Set(ZONES.flatMap((zone) => zone.slots));

  it("opens what is worn on that part of the body, outermost first", () => {
    expect(
      slotAt(topHalf, "shoes", new Set(["layer", "top"]), all, "tap"),
    ).toBe("layer");
    expect(slotAt(topHalf, "shoes", new Set(["top"]), all, "tap")).toBe("top");
  });

  it("opens the usual part when nothing is on there", () => {
    expect(slotAt(topHalf, "shoes", new Set(), all, "tap")).toBe("top");
    expect(slotAt(legs, "top", new Set(), all, "swipe")).toBe("bottom");
    expect(slotAt(head, "top", new Set(), all, "tap")).toBe("accessory");
  });

  it("moves inward on a second tap, and stays put for a swipe", () => {
    expect(
      slotAt(topHalf, "layer", new Set(["layer", "top"]), all, "tap"),
    ).toBe("dress");
    expect(slotAt(topHalf, "top", new Set(["top"]), all, "tap")).toBe("layer");
    expect(
      slotAt(topHalf, "top", new Set(["layer", "top"]), all, "swipe"),
    ).toBe("top");
  });

  it("passes over parts the wearer has nothing for", () => {
    const stocked = new Set(["layer", "top"] as const);
    expect(slotAt(topHalf, "layer", new Set(), stocked, "tap")).toBe("top");
    expect(slotAt(topHalf, "shoes", new Set(), new Set(["layer"]), "tap")).toBe(
      "layer",
    );
    expect(slotAt(legs, "top", new Set(), new Set(), "swipe")).toBe("bottom");
  });
});

describe("flip", () => {
  const ids = (change: ReturnType<typeof flip<{ id: string }>>) => [
    change.off?.id ?? null,
    change.on?.id ?? null,
  ];

  it("starts at either end when nothing is on", () => {
    expect(ids(flip(rack, [], 1))).toEqual([null, "a"]);
    expect(ids(flip(rack, [], -1))).toEqual([null, "c"]);
  });

  it("swaps the piece for its neighbor", () => {
    expect(ids(flip(rack, ["a"], 1))).toEqual(["a", "b"]);
    expect(ids(flip(rack, ["b"], -1))).toEqual(["b", "a"]);
  });

  it("comes to nothing past either end", () => {
    expect(ids(flip(rack, ["c"], 1))).toEqual(["c", null]);
    expect(ids(flip(rack, ["a"], -1))).toEqual(["a", null]);
  });

  it("changes only the last of several pieces worn together", () => {
    expect(ids(flip(rack, ["a", "b"], 1))).toEqual(["b", "c"]);
  });

  it("skips a piece that is already on", () => {
    expect(ids(flip(rack, ["a", "b"], -1))).toEqual(["b", null]);
  });

  it("ignores what is worn from another rack", () => {
    expect(ids(flip(rack, ["shoes"], 1))).toEqual([null, "a"]);
  });

  it("has nowhere to go on an empty rack", () => {
    expect(ids(flip([], [], 1))).toEqual([null, null]);
  });
});

describe("letGo", () => {
  const figure = 165;
  it.each([
    ["a quick flick left turns to the next piece", -60, 4, 120, "next"],
    ["a quick flick right turns back", 60, -8, 120, "back"],
    ["a slow pull to the side takes it off", -90, 10, 600, "off"],
    ["a pull down to the tray takes it off", 10, 140, 200, "off"],
    ["a small move leaves it on", 20, 12, 500, "stay"],
  ] as const)("%s", (_, dx, dy, ms, expected) => {
    expect(letGo({ dx, dy, ms }, figure)).toBe(expected);
  });
});
