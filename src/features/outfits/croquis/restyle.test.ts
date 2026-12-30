import { describe, expect, it } from "vitest";
import type { CroquisSlot, Look } from "./croquis";
import { lookWith } from "./details";
import { calledNow, restyled, styledAs, withDetail } from "./restyle";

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

describe("calledNow", () => {
  /** What is drawn, without the name it goes by. */
  const drawn = (piece: { name: string; look: unknown }, slot: CroquisSlot) => {
    const {
      name: _,
      as: __,
      ...rest
    } = lookWith(piece.name, slot, piece.look) as Look;
    return rest;
  };
  const black = "#27221f";

  it.each([
    ["Black turtleneck", "top", "Lucky one"],
    ["Black dress", "dress", "Lucky dress"],
    ["Burgundy velvet maxi dress", "dress", "The New Year’s one"],
    ["Levi’s jeans", "bottom", "My good jeans"],
    ["Red cowboy boots", "shoes", "Dancing shoes"],
    ["Red cowboy boots", "shoes", "My red shoes"],
    ["White beanie", "accessory", "Nana’s"],
    ["Black tights", "under", "The warm ones"],
  ] as const)("goes on drawing the %s (%s) as %s", (was, slot, name) => {
    const piece = calledNow({ name: was, slot, look: null }, ` ${name} `);
    expect(piece.name).toBe(name);
    expect(drawn(piece, slot)).toEqual(drawn({ name: was, look: null }, slot));
  });

  it("draws what the new name says and the old one didn’t", () => {
    const dress = { name: "Black dress", slot: "dress", look: null } as const;
    expect(calledNow(dress, "Green dress")).toEqual({
      name: "Green dress",
      look: null,
    });
    expect(calledNow(dress, "Black jumpsuit")).toEqual({
      name: "Black jumpsuit",
      look: null,
    });
    expect(
      lookWith("Velvet dress", "dress", calledNow(dress, "Velvet dress").look),
    ).toMatchObject({ color: black, material: "velvet" });
  });

  it("keeps a color someone picked when the name only says it again", () => {
    const look = { color: "#2030a0" };
    const piece = { name: "Blue dress", slot: "dress", look } as const;
    expect(calledNow(piece, "My blue dress").look).toEqual(look);
  });

  it("leaves a typed name alone when the color changes afterwards", () => {
    for (const [was, slot, name] of [
      ["Black turtleneck", "top", "Lucky one"],
      ["White beanie", "accessory", "Nana’s"],
    ] as const) {
      const called = calledNow({ name: was, slot, look: null }, name);
      const look = lookWith(called.name, slot, called.look) as Look;
      const red = restyled(withDetail(look, slot, "color", "#bf2b2b"), slot);
      expect(red.name).toBe(name);
      expect(lookWith(red.name, slot, red.look)).toMatchObject({
        color: "#bf2b2b",
      });
    }
  });

  it("changes only the color word of a typed name that has one", () => {
    const called = calledNow(
      { name: "Black dress", slot: "dress", look: null },
      "Mom’s black party dress",
    );
    const look = lookWith(called.name, "dress", called.look) as Look;
    expect(
      restyled(withDetail(look, "dress", "color", "#bf2b2b"), "dress").name,
    ).toBe("Mom’s red party dress");
  });

  it("knows a piece again when its name says what it is once more", () => {
    const nanas = calledNow(
      { name: "White beanie", slot: "accessory", look: null },
      "Nana’s",
    );
    expect(
      calledNow({ ...nanas, slot: "accessory" }, "Nana’s green beanie"),
    ).toEqual({ name: "Nana’s green beanie", look: null });
  });

  it("keeps the name of something that has no picture", () => {
    expect(
      calledNow({ name: "Fan", slot: "extra", look: null }, " Paper fan "),
    ).toEqual({ name: "Paper fan", look: null });
  });
});
