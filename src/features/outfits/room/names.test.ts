import { describe, expect, it } from "vitest";
import { HAIR_STYLES } from "../croquis/croquis";
import { SLOT_VALUES, type Slot, slotFor } from "../garments";
import { newPiece } from "../typed";
import { hairSaid, withHair } from "./hair-note";
import { FIRST, kindNames, shortName, shortNames } from "./names";

describe("short names on hangers", () => {
  it.each([
    ["Camel double-breasted wool coat", "Wool coat"],
    ["White puffer jacket", "Puffer"],
    ["Cream cable knit sweater", "Sweater"],
    ["Black turtleneck", "Turtleneck"],
    ["Plaid pleated mini skirt", "Mini skirt"],
    ["Brown cowboy boots", "Cowboy"],
    ["Black crossbody bag", "Crossbody"],
    ["Coat", "Coat"],
    ["Black", "Black"],
  ])("%s is %s", (name, short) => {
    expect(shortName(name)).toBe(short);
  });

  const side = (...names: string[]) => [
    ...shortNames(names.map((name, id) => ({ id: `${id}`, name }))).values(),
  ];
  it("tells two of the same kind apart by what differs", () => {
    expect(side("Cream sweater", "Grey sweater", "Silk blouse")).toEqual([
      "Cream",
      "Grey",
      "Silk blouse",
    ]);
    expect(side("Black snow boots", "Brown snow boots", "Heels")).toEqual([
      "Black",
      "Brown",
      "Heels",
    ]);
  });
  it("leaves two of the same name their short name", () => {
    expect(side("Black turtleneck", "Black turtleneck")).toEqual([
      "Turtleneck",
      "Turtleneck",
    ]);
  });
});

describe("the word under a picture of what she has on", () => {
  const on = (...names: string[]) => [
    ...kindNames(
      names.map((name, id) => ({
        id: `${id}`,
        name,
        slot: slotFor({ name, category: "clothing" }),
      })),
    ).values(),
  ];
  it("is what the piece is", () => {
    expect(
      on("Camel wool coat", "Black heeled boots", "Tights, black", "Red"),
    ).toEqual(["Coat", "Boots", "Tights", "Red"]);
  });
  it("is the name someone gave it, if that fits", () => {
    const own = (name: string, slot: Slot) =>
      kindNames([{ id: "0", name, slot }]).get("0");
    expect(own("Lucky one", "dress")).toBe("Lucky one");
    expect(own("Nana’s", "accessory")).toBe("Nana’s");
    expect(own("The one from Paris", "dress")).toBe("Dress");
    expect(own("My very favorite one", "accessory")).toBe("One");
  });
  it("tells two of one kind apart", () => {
    expect(on("Cream sweater", "Grey sweater", "Blue jeans")).toEqual([
      "Cream",
      "Grey",
      "Jeans",
    ]);
  });
});

describe("hair in the styling note", () => {
  it("reads back every style it writes", () => {
    for (const style of HAIR_STYLES) {
      expect(hairSaid(withHair("Red lip", style))).toBe(style);
    }
  });
  it("changes only the hair", () => {
    expect(withHair("Sleek low bun, red lip", "braids")).toBe(
      "Braids, red lip",
    );
    expect(withHair("Red lip, blonde bob wig", "ponytail")).toBe(
      "Red lip, blonde ponytail",
    );
    expect(withHair("Top knot, red lip", null)).toBe("Red lip");
    expect(withHair("Top knot", null)).toBe("");
  });
});

describe("the first piece of a part", () => {
  it.each(SLOT_VALUES)("the example for %s goes in that part", (slot) => {
    expect(slotFor(newPiece(FIRST[slot].like, slot, null))).toBe(slot);
  });
});
