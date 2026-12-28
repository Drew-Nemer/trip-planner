import { describe, expect, it } from "vitest";
import { hintsFor, slotByName, slotFor } from "./garments";
import { parseInspo } from "./inspo";
import { inWearingOrder, whenLabel } from "./when";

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
    // Worn from the shoulders down, or in two halves that go together
    ["Swimsuit", "dress"],
    ["Bathing suit", "dress"],
    ["Bikini", "dress"],
    ["Pajamas", "dress"],
    ["Pyjama set", "dress"],
    ["Nightgown", "dress"],
    ["Matching set", "dress"],
    ["Snowsuit", "dress"],
    ["White snow bibs", "dress"],
    // One half of them
    ["Bikini top", "top"],
    ["Rash guard", "top"],
    ["Pajama top", "top"],
    ["Bikini bottoms", "bottom"],
    ["Swim trunks", "bottom"],
    ["Pajama pants", "bottom"],
    ["Suit jacket", "layer"],
    ["Suit pants", "bottom"],
    ["Fluffy robe", "layer"],
    ["Dressing gown", "layer"],
    ["Boxers", "under"],
  ])("puts %s in the %s slot", (name, slot) => {
    expect(slotFor(piece(name))).toBe(slot);
  });

  it("falls back on the packing category", () => {
    expect(slotFor(piece("Mascara", "beauty"))).toBe("beauty");
    expect(slotFor(piece("Phone charger", "electronics"))).toBe("extra");
  });

  it("goes by what someone said over what the name suggests", () => {
    expect(slotFor({ ...piece("Docs", "other"), slot: "shoes" })).toBe("shoes");
    expect(slotFor({ ...piece("Silk shirt"), slot: "layer" })).toBe("layer");
  });

  it("knows when a name does not say where it is worn", () => {
    expect(slotByName("Docs")).toBeNull();
    expect(slotByName("Ankle boots")).toBe("shoes");
    for (const hat of ["Fedora", "Ear muffs", "Silk headscarf", "Navy hijab"])
      expect(slotByName(hat)).toBe("accessory");
    for (const hose of ["Pantyhose", "Nude panty hose", "Black nylons"])
      expect(slotByName(hose)).toBe("under");
  });
});

describe("when an outfit is worn", () => {
  it("labels whichever half is known", () => {
    expect(whenLabel({ day: "2027-01-02", time_of_day: "evening" })).toBe(
      "Sat, Jan 2 · Evening",
    );
    expect(whenLabel({ day: null, time_of_day: "travel" })).toBe("Travel");
    expect(whenLabel({ day: null, time_of_day: null })).toBeNull();
  });

  it("orders outfits by day, then time of day, with undated ones last", () => {
    const outfits = [
      { name: "any", day: null, time_of_day: null },
      { name: "sat-night", day: "2027-01-02", time_of_day: "evening" },
      { name: "sat-morning", day: "2027-01-02", time_of_day: "morning" },
      { name: "fri-drive", day: "2027-01-01", time_of_day: "travel" },
      { name: "sat", day: "2027-01-02", time_of_day: null },
    ] as const;
    expect(inWearingOrder([...outfits]).map((outfit) => outfit.name)).toEqual([
      "fri-drive",
      "sat-morning",
      "sat-night",
      "sat",
      "any",
    ]);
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
