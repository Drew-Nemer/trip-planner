import { describe, expect, it } from "vitest";
import {
  type CroquisSlot,
  drawFigure,
  type Look,
  lookFor,
  stylingFor,
} from "./croquis";

function look(name: string, slot: CroquisSlot): Look {
  const found = lookFor(name, slot);
  if (!found) throw new Error(`"${name}" was not drawn`);
  return found;
}

describe("lookFor", () => {
  it("reads the cut and length of trousers", () => {
    expect(look("Black wide-leg pants", "bottom")).toMatchObject({
      draw: "pants",
      leg: "wide",
      length: "full",
      color: "#27221f",
      colorKnown: true,
    });
    expect(look("flare jeans", "bottom")).toMatchObject({ leg: "flare" });
    expect(look("grey joggers", "bottom")).toMatchObject({ leg: "jogger" });
    expect(look("denim shorts", "bottom")).toMatchObject({ length: "short" });
  });

  it("draws blue jeans as denim, and black jeans as black", () => {
    expect(look("Blue jeans", "bottom").color).toBe("#55769e");
    expect(look("Black jeans", "bottom").color).toBe("#27221f");
  });

  it("reads the neck, sleeves, fit and length of a top", () => {
    expect(look("cream cropped sweater", "top")).toMatchObject({
      draw: "top",
      length: "crop",
      sleeve: "long",
      knit: true,
    });
    expect(look("black turtleneck", "top")).toMatchObject({
      neck: "turtle",
      fit: "fitted",
    });
    expect(look("white tee", "top")).toMatchObject({ sleeve: "short" });
    expect(look("oversized button-down shirt", "top")).toMatchObject({
      neck: "collar",
      fit: "oversized",
    });
  });

  it("reads skirts and dresses", () => {
    expect(look("pink pleated mini skirt", "bottom")).toMatchObject({
      draw: "skirt",
      shape: "pleated",
      length: "mini",
    });
    expect(look("Little black dress", "dress")).toMatchObject({
      draw: "dress",
      length: "mini",
    });
    expect(look("floral maxi dress", "dress")).toMatchObject({
      length: "maxi",
      print: "floral",
    });
    expect(look("olive jumpsuit", "dress")).toMatchObject({ draw: "jumpsuit" });
  });

  it("tells coats, puffers and blazers apart", () => {
    expect(look("long camel coat", "layer")).toMatchObject({
      style: "coat",
      length: "long",
    });
    expect(look("red puffer jacket", "layer")).toMatchObject({
      style: "puffer",
    });
    expect(look("puffer vest", "layer")).toMatchObject({ sleeves: false });
    expect(look("navy blazer", "layer")).toMatchObject({ style: "blazer" });
  });

  it("pulls a hoodie on instead of wearing it open", () => {
    expect(look("oversized grey hoodie", "layer")).toMatchObject({
      draw: "top",
      hood: true,
    });
  });

  it("keeps a piece uncoloured when no colour is named", () => {
    expect(look("sweater", "top").colorKnown).toBe(false);
  });

  it("leaves out what is never drawn", () => {
    expect(lookFor("underwear", "under")).toBeNull();
    expect(lookFor("phone charger", "extra")).toBeNull();
  });
});

describe("stylingFor", () => {
  it("reads hair and lips from a styling note", () => {
    expect(stylingFor("sleek bun, red lip")).toEqual({
      hair: { style: "bun", color: "#4a3024" },
      lips: "#b3262b",
    });
    expect(stylingFor("blonde ponytail").hair).toEqual({
      style: "ponytail",
      color: "#dcbd7c",
    });
  });
});

describe("drawFigure", () => {
  const wardrobe: [string, CroquisSlot][] = [
    ["white tank top", "top"],
    ["striped long sleeve tee", "top"],
    ["silk cami", "top"],
    ["strapless top", "top"],
    ["square neck bodysuit", "top"],
    ["v-neck sweater", "top"],
    ["black leggings", "bottom"],
    ["cream wide-leg trousers", "bottom"],
    ["dark wash flare jeans", "bottom"],
    ["grey joggers", "bottom"],
    ["bermuda shorts", "bottom"],
    ["capri pants", "bottom"],
    ["pencil skirt", "bottom"],
    ["pleated midi skirt", "bottom"],
    ["maxi skirt", "bottom"],
    ["slip dress", "dress"],
    ["sweater dress", "dress"],
    ["shirt dress", "dress"],
    ["romper", "dress"],
    ["matching set", "dress"],
    ["trench coat", "layer"],
    ["cropped denim jacket", "layer"],
    ["long cardigan", "layer"],
    ["parka", "layer"],
    ["poncho", "layer"],
    ["zip-up hoodie", "layer"],
    ["white sneakers", "shoes"],
    ["ankle boots", "shoes"],
    ["knee-high boots", "shoes"],
    ["snow boots", "shoes"],
    ["hiking boots", "shoes"],
    ["heels", "shoes"],
    ["sandals", "shoes"],
    ["loafers", "shoes"],
    ["crossbody bag", "bag"],
    ["tote bag", "bag"],
    ["clutch", "bag"],
    ["backpack", "bag"],
    ["purse", "bag"],
    ["black tights", "under"],
    ["wool socks", "under"],
    ["beanie", "accessory"],
    ["sun hat", "accessory"],
    ["baseball cap", "accessory"],
    ["plaid scarf", "accessory"],
    ["sunglasses", "accessory"],
    ["belt", "accessory"],
    ["gold necklace", "accessory"],
    ["gold hoops", "accessory"],
    ["pearl earrings", "accessory"],
    ["watch", "accessory"],
    ["gloves", "accessory"],
    ["headband", "accessory"],
    ["tie", "accessory"],
  ];

  it("draws every kind of piece as a clean path", () => {
    for (const [name, slot] of wardrobe) {
      const shapes = drawFigure([look(name, slot)]);
      expect(shapes.length, name).toBeGreaterThan(14);
      for (const shape of shapes)
        expect(shape.d, name).toMatch(/^M[-\d. CaZ]+$/);
    }
  });

  it("draws every hairstyle", () => {
    for (const note of ["bun", "ponytail", "braids", "bob", "pixie", "curls"])
      for (const shape of drawFigure([], stylingFor(note)))
        expect(shape.d, note).toMatch(/^M[-\d. CaZ]+$/);
  });

  it("puts a coat over a dress, and the dress over the body", () => {
    const dress = look("red dress", "dress");
    const coat = look("camel coat", "layer");
    const fills = drawFigure([coat, dress])
      .map((shape) => shape.fill)
      .filter((fill) => fill === dress.color || fill === coat.color);
    expect(fills.indexOf(dress.color)).toBeLessThan(fills.indexOf(coat.color));
  });
});
