import { describe, expect, it } from "vitest";
import { slotFor, slotTyped } from "../garments";
import { brandIn } from "./brands";
import { lookFor } from "./croquis";
import {
  change,
  changesBetween,
  detailsFor,
  lookWith,
  readChanges,
  summaryOf,
  withChanges,
} from "./details";
import { drawPicture, drawPiece } from "./piece";

const look = (name: string, slot: Parameters<typeof lookFor>[1]) => {
  const read = lookFor(name, slot);
  if (!read) throw new Error(`${name} is not drawn`);
  return read;
};

const PIECES: [string, Parameters<typeof lookFor>[1]][] = [
  ["Black turtleneck", "top"],
  ["Pink corset top", "top"],
  ["Navy tube top", "top"],
  ["Levi's", "bottom"],
  ["Plaid pleated mini skirt", "bottom"],
  ["Red bandage dress", "dress"],
  ["Navy halter jumpsuit", "dress"],
  ["Pink silk pajamas", "dress"],
  ["Navy swimsuit", "dress"],
  ["Red halter bikini", "dress"],
  ["Black bikini bottoms", "bottom"],
  ["Camel double-breasted wool coat", "layer"],
  ["White puffer vest", "layer"],
  ["Brown cowboy boots", "shoes"],
  ["Leopard clutch", "bag"],
  ["Grey wool scarf", "accessory"],
];

describe("reading a typed name", () => {
  it.each([
    ["Black turtleneck", "top", { neck: "turtle", color: "#27221f" }],
    ["Red cowl neck satin top", "top", { neck: "cowl", material: "satin" }],
    ["White sweetheart top", "top", { neck: "sweetheart" }],
    ["Black corset top", "top", { boned: true, neck: "sweetheart" }],
    ["Navy tube top", "top", { neck: "strapless" }],
    ["Grey argyle sweater", "top", { print: "argyle" }],
    ["Cream cable knit sweater", "top", { material: "cable" }],
    ["Leopard print bodysuit", "top", { print: "animal" }],
    ["Black micro skirt", "bottom", { length: "micro" }],
    ["Red bandage skirt", "bottom", { shape: "bandage" }],
    ["Black bodycon midi skirt", "bottom", { shape: "bodycon" }],
    ["Camel pencil skirt", "bottom", { shape: "pencil" }],
    ["Floral maxi dress", "dress", { print: "floral", length: "maxi" }],
    ["White puffer jacket", "layer", { style: "puffer" }],
    ["Brown cowboy boots", "shoes", { style: "cowboy" }],
  ] as const)("%s", (name, slot, expected) => {
    expect(look(name, slot)).toMatchObject(expected);
  });

  it("keeps a brand as a word and does not read it as a color", () => {
    expect(brandIn("Old Navy tee", "top")).toEqual({
      brand: "Old Navy",
      text: "tee",
    });
    expect(look("Old Navy white tee", "top").colorKnown).toBe(true);
    expect(look("Old Navy tee", "top").color).toBe(look("tee", "top").color);
  });

  it("knows where a brand is worn, but not when it is only a word", () => {
    expect(slotFor({ name: "Levi's", category: "clothing" })).toBe("bottom");
    expect(slotFor({ name: "Travel docs", category: "documents" })).toBe(
      "extra",
    );
    expect(slotTyped("Docs", "shoes")).toBe("shoes");
    expect(slotTyped("Red lipstick", "top")).toBe("beauty");
    expect(slotTyped("Umbrella", "top")).toBe("accessory");
    expect(slotTyped("Makeup bag", "bag")).toBe("beauty");
    expect(slotTyped("Garment bag", "layer")).toBe("extra");
    expect(slotTyped("Water bottle", "top")).toBe("extra");
    expect(slotTyped("Something blue", "accessory")).toBe("accessory");
  });

  it.each([
    ["Pink corset", "top"],
    ["Black bodysuit", "top"],
    ["White dress shirt", "top"],
    ["Wrap skirt", "bottom"],
    ["Fleece lined leggings", "bottom"],
    ["Trench", "layer"],
    ["Stilettos", "shoes"],
    ["Silk scarves", "accessory"],
  ] as const)("%s is worn as %s", (name, slot) => {
    expect(slotFor({ name, category: "clothing" })).toBe(slot);
  });
});

describe("changing a piece", () => {
  it("offers what it is now as one of the choices", () => {
    for (const [name, slot] of PIECES)
      for (const detail of detailsFor(look(name, slot))) {
        if (detail.key === "color") continue;
        expect(
          detail.choices.map((choice) => choice.value),
          `${name}: ${detail.key}`,
        ).toContain(detail.value);
      }
  });

  // One test for each piece: all of them in one takes seconds on a busy machine.
  it.each(
    PIECES,
  )("draws every choice of “%s”, and reads it back", (name, slot) => {
    const read = look(name, slot);
    for (const detail of detailsFor(read))
      for (const choice of detail.choices) {
        const label = `${detail.key} ${choice.value}`;
        const edited = change(read, detail.key, choice.value);
        const now = detailsFor(edited).find((d) => d.key === detail.key);
        expect(now?.value, label).toBe(choice.value);
        expect(drawPiece(edited).shapes.length, label).toBeGreaterThan(0);
        const kept = JSON.parse(JSON.stringify(changesBetween(read, edited)));
        expect(detailsFor(withChanges(read, readChanges(kept))), label).toEqual(
          detailsFor(edited),
        );
      }
  });

  it("keeps choices that go together", () => {
    const tee = look("White tee", "top");
    expect(change(tee, "neck", "halter")).toMatchObject({ sleeve: "none" });
    const halter = change(tee, "neck", "halter");
    expect(change(halter, "sleeve", "long")).toMatchObject({ neck: "scoop" });
  });

  it("keeps nothing when a change is undone", () => {
    const read = look("Black turtleneck", "top");
    const back = change(change(read, "neck", "v"), "neck", "turtle");
    expect(changesBetween(read, back)).toEqual({});
  });

  it("ignores what it does not understand", () => {
    const plain = lookWith("Black turtleneck", "top");
    for (const bad of [
      null,
      "v",
      [],
      { neck: 4 },
      { neck: "nope" },
      { color: "url(#x)" },
      { wings: "yes" },
    ])
      expect(lookWith("Black turtleneck", "top", bad)).toEqual(plain);
  });

  it("says what it understood", () => {
    expect(summaryOf(look("Black turtleneck", "top"))).toContain("Turtleneck");
  });
});

describe("the small pictures of small things", () => {
  it("shows what would be a speck beside the figure as a drawing of its own", () => {
    for (const [name, slot] of [
      ["Red gloves", "accessory"],
      ["Red mittens", "accessory"],
      ["Gold hoops", "accessory"],
      ["Gold earrings", "accessory"],
      ["Pearl studs", "accessory"],
      ["Gold bracelet", "accessory"],
      ["Gold watch", "accessory"],
      ["Red scarf", "accessory"],
      ["Black crossbody bag", "bag"],
      ["Black tote", "bag"],
      ["Red socks", "under"],
    ] as const) {
      const piece = look(name, slot);
      const { shapes, viewBox } = drawPicture(piece);
      expect(viewBox, name).toMatch(/^2 -?[\d.]+ 98 98$/);
      expect(shapes[0].fill, name).toBe(piece.color);
      expect(drawPiece(piece).viewBox, name).not.toBe(viewBox);
    }
  });

  it("lays the halves of a set beside each other", () => {
    const pajamas = look("Pink pajamas", "dress");
    const size = (viewBox: string) => viewBox.split(" ").slice(2).map(Number);
    const [laidOut, worn] = [drawPicture(pajamas), drawPiece(pajamas)];
    expect(laidOut.shapes).toHaveLength(worn.shapes.length);
    expect(size(laidOut.viewBox)[0]).toBeGreaterThan(size(worn.viewBox)[0]);
    expect(size(laidOut.viewBox)[1]).toBeLessThan(size(worn.viewBox)[1]);
  });
});

describe("the small picture of trousers", () => {
  it("has the legs apart, so a wide pair is not taken for a skirt", () => {
    const width = (viewBox: string) => Number(viewBox.split(" ")[2]);
    for (const name of ["Black snow pants", "Wide-leg jeans"]) {
      const pants = look(name, "bottom");
      const [small, worn] = [drawPicture(pants), drawPiece(pants)];
      expect(small.shapes, name).toHaveLength(worn.shapes.length);
      expect(width(small.viewBox), name).toBeGreaterThan(
        width(worn.viewBox) + 10,
      );
    }
  });

  it("leaves a skirt as it is worn", () => {
    const skirt = look("Black maxi skirt", "bottom");
    expect(drawPicture(skirt)).toEqual(drawPiece(skirt));
  });
});

describe("the small picture of a shoe", () => {
  it("is a pair", () => {
    const { shapes } = drawPicture(look("Brown cowboy boots", "shoes"));
    const [other, front] = [
      shapes.slice(0, shapes.length / 2),
      shapes.slice(shapes.length / 2),
    ];
    expect(other.map(({ fill }) => fill)).toEqual(
      front.map(({ fill }) => fill),
    );
    expect(other[0].d).not.toBe(front[0].d);
  });

  it("is drawn from the side, in the shoe's own color", () => {
    const heels = look("Red heels", "shoes");
    const { shapes, viewBox } = drawPicture(heels);
    expect(viewBox).not.toBe(drawPiece(heels).viewBox);
    expect(shapes.some((shape) => shape.fill === heels.color)).toBe(true);
  });

  it("differs between any two kinds of shoe", () => {
    const names = [
      "white sneakers",
      "white high-tops",
      "white flats",
      "white loafers",
      "white mary janes",
      "white mules",
      "white slippers",
      "white sandals",
      "white strappy heels",
      "white heels",
      "white platforms",
      "white ankle boots",
      "white chelsea boots",
      "white combat boots",
      "white cowboy boots",
      "white snow boots",
      "white rain boots",
      "white knee-high boots",
      "white over-the-knee boots",
    ];
    const drawn = names.map((name) =>
      drawPicture(look(name, "shoes"))
        .shapes.map((shape) => shape.d)
        .join(),
    );
    expect(new Set(drawn).size).toBe(names.length);
  });
});
