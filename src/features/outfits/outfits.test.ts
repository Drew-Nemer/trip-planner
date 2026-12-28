import { describe, expect, it } from "vitest";
import { hintsFor, slotFor } from "./garments";
import { parseInspo } from "./inspo";

const piece = (name: string, category = "clothing") =>
  ({ name, category }) as Parameters<typeof slotFor>[0];

describe("slotFor", () => {
  it.each([
    ["Black turtleneck", "top"],
    ["Wide-leg jeans", "bottom"],
    ["Sweater dress", "dress"],
    ["Wool coat", "layer"],
    ["Ankle boots", "shoes"],
    ["Crossbody bag", "bag"],
    ["Gold hoops", "accessory"],
    ["Tights", "under"],
  ])("puts %s in the %s slot", (name, slot) => {
    expect(slotFor(piece(name))).toBe(slot);
  });

  it("falls back on the packing category", () => {
    expect(slotFor(piece("Mascara", "beauty"))).toBe("beauty");
    expect(slotFor(piece("Phone charger", "electronics"))).toBe("extra");
  });
});

describe("hintsFor", () => {
  it("says nothing about an empty outfit", () => {
    expect(hintsFor(new Set())).toEqual([]);
  });

  it("notices a missing half and missing shoes, but a dress is complete", () => {
    expect(hintsFor(new Set(["top"] as const))).toEqual([
      "No bottom yet",
      "No shoes yet",
    ]);
    expect(hintsFor(new Set(["dress", "shoes"] as const))).toEqual([]);
  });
});

describe("parseInspo", () => {
  it("keeps web links and labels them by site", () => {
    expect(
      parseInspo("https://www.tiktok.com/@a/video/1\npinterest.com/pin/2 nope"),
    ).toEqual([
      { href: "https://www.tiktok.com/@a/video/1", label: "tiktok.com" },
      { href: "https://pinterest.com/pin/2", label: "pinterest.com" },
    ]);
  });

  it("drops anything that is not a web link", () => {
    expect(parseInspo("javascript:alert(1).x")).toEqual([]);
    expect(parseInspo(null)).toEqual([]);
  });
});
