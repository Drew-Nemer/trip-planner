import { describe, expect, it } from "vitest";
import { KITS } from "@/features/packing/kits";
import {
  GARMENT_SHAPE_VALUES,
  GARMENT_SHAPES,
  garmentShapeFor,
} from "./shapes";

describe("the drawings", () => {
  it("are all well-formed paths inside the shared box", () => {
    for (const shape of GARMENT_SHAPE_VALUES) {
      const drawing = GARMENT_SHAPES[shape];
      const paths = [
        drawing.body,
        ...(drawing.parts ?? []).map((part) => part.d),
        ...(drawing.lines ?? []),
      ];
      for (const d of paths) {
        expect(d, shape).toMatch(/^M[\d\s.MLQAHVZ-]+$/);
        for (const n of d.match(/-?\d+(\.\d+)?/g) ?? []) {
          expect(Number(n), `${shape}: ${d}`).toBeGreaterThanOrEqual(-2);
          expect(Number(n), `${shape}: ${d}`).toBeLessThanOrEqual(100);
        }
      }
      for (const [x, y] of drawing.dots ?? []) {
        expect(x, shape).toBeGreaterThan(0);
        expect(y, shape).toBeLessThan(100);
      }
    }
  });

  it("include what the figure does not draw", () => {
    for (const shape of [
      "bra",
      "briefs",
      "socks",
      "tights",
      "bodysuit",
      "swimsuit",
      "pajamas",
    ])
      expect(GARMENT_SHAPE_VALUES).toContain(shape);
  });
});

describe("garmentShapeFor", () => {
  it.each([
    ["Underwear", "briefs"],
    ["Sports bra", "bra"],
    ["Pantyhose", "tights"],
    ["Shapewear", "bodysuit"],
    ["Wool socks", "socks"],
    ["Long underwear", "leggings"],
    ["Pajamas", "pajamas"],
    ["Swimsuit for the hot tub", "swimsuit"],
    ["Swim trunks", "shorts"],
    ["Bathrobe", "coat"],
    ["T-shirts", "tshirt"],
    ["Black turtleneck", "turtleneck"],
    ["Thermal base layers", "longsleeve"],
    ["Fleece mid layer", "sweater"],
    ["Silk blouse", "blouse"],
    ["Flannel shirt", "shirt"],
    ["Tank top", "tank"],
    ["Jeans", "trousers"],
    ["Snow pants", "trousers"],
    ["Yoga pants", "leggings"],
    ["Sweatpants", "joggers"],
    ["Winter coat", "parka"],
    ["Ski jacket", "parka"],
    ["Puffer", "puffer"],
    ["Rain jacket", "jacket"],
    ["Puffer vest", "puffer"],
    ["Snow boots", "boot"],
    ["Running shoes", "sneaker"],
    ["Slippers", "flat"],
    ["Evening shoes", "heel"],
    ["Beanie", "beanie"],
    ["Sun hat", "hat"],
    ["Gloves", "gloves"],
    ["Scarf", "scarf"],
    ["Sunglasses", "sunglasses"],
    ["Reading glasses", "glasses"],
    ["Crossbody bag", "bag"],
    ["Daypack", "backpack"],
    ["Money belt", "belt"],
    ["Belt bag", "bag"],
  ])("draws %s as a %s", (name, shape) => {
    expect(garmentShapeFor(name)).toBe(shape);
  });

  it("lets the more specific name win", () => {
    expect(garmentShapeFor("Dress socks")).toBe("socks");
    expect(garmentShapeFor("Dress shoes")).toBe("oxford");
    expect(garmentShapeFor("Dress shirt")).toBe("shirt");
    expect(garmentShapeFor("Dress pants")).toBe("trousers");
    expect(garmentShapeFor("Shirt dress")).toBe("dress");
    expect(garmentShapeFor("Sweater dress")).toBe("dress");
  });

  it("does not see a garment inside the name of something else", () => {
    for (const name of [
      "Laptop",
      "Watch charger",
      "Hair ties",
      "Flat iron",
      "Sleeping bag",
      "Shoe bag",
      "Shower cap",
      "Sock liners",
      "Shoe polish",
      "Tie-dye kit",
      "Garment bag",
      "Travel steamer",
      "Sunscreen",
      "Passport",
    ])
      expect(garmentShapeFor(name), name).toBeNull();
  });

  it("draws every piece of clothing and every shoe the starter kits name", () => {
    const undrawn = KITS.flatMap((kit) => kit.rules)
      .filter(
        (rule) => rule.category === "clothing" || rule.category === "shoes",
      )
      .filter((rule) => garmentShapeFor(rule.name) === null)
      .map((rule) => rule.name);
    expect(undrawn).toEqual(["Kid clothes"]);
  });

  it("leaves the starter kits' toiletries, papers and gadgets alone", () => {
    const drawn = KITS.flatMap((kit) => kit.rules)
      .filter((rule) =>
        ["toiletries", "health", "documents", "electronics", "other"].includes(
          rule.category,
        ),
      )
      .filter((rule) => garmentShapeFor(rule.name) !== null)
      .map((rule) => rule.name);
    expect(drawn).toEqual([]);
  });
});
