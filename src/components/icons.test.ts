import {
  BatteryCharging,
  Glasses,
  Headphones,
  HeartHandshake,
  Laptop,
  Moon,
  Package,
  Pill,
  Plug,
  Shirt,
  Toothbrush,
  Wheat,
} from "lucide-react";
import { describe, expect, it } from "vitest";
import {
  Beanie,
  BlowDryer,
  Boot,
  Bra,
  Coat,
  Dress,
  Hairbrush,
  Heel,
  iconFor,
  LitterBox,
  PACKING_ICONS,
  Pants,
  PetBowl,
  Pouch,
  Shapewear,
  Skirt,
  SLOT_ICONS,
  Sock,
  Sunglasses,
  Sweater,
  Swimsuit,
  TankTop,
  Tights,
  Underwear,
} from "./icons";

describe("iconFor", () => {
  it.each([
    ["Blow dryer", BlowDryer],
    ["hair straightener", BlowDryer],
    ["Shapewear", Shapewear],
    ["pantyhose", Tights],
    ["black tights", Tights],
    ["underwear", Underwear],
    ["strapless bra", Bra],
    ["medication", Pill],
    ["glasses", Glasses],
    ["sunglasses", Sunglasses],
    ["litter box", LitterBox],
    ["cat food", PetBowl],
    ["hay", Wheat],
    ["notes for the pet sitter", HeartHandshake],
    ["toothbrush", Toothbrush],
    ["toiletry bag", Pouch],
    ["makeup bag", Pouch],
    ["camel coat", Coat],
    ["snow boots", Boot],
    ["black heels", Heel],
    ["ski socks", Sock],
    ["phone charger", BatteryCharging],
    ["headphones", Headphones],
  ])("finds the icon for %s", (name, icon) => {
    expect(iconFor(name)).toBe(icon);
  });

  it("is not fooled by a word inside another word", () => {
    expect(iconFor("black slip dress")).toBe(Dress);
    expect(iconFor("laptop")).toBe(Laptop);
    expect(iconFor("iPad")).toBe(Laptop);
    expect(iconFor("spring jacket")).toBe(Coat);
    expect(iconFor("wrap dress")).toBe(Dress);
    expect(iconFor("dress pants")).toBe(Pants);
    expect(iconFor("dress shirt")).toBe(Shirt);
  });

  it.each([
    ["Cable knit sweater", Sweater],
    ["Blush silk blouse", Shirt],
    ["Blush pink dress", Dress],
    ["Boot cut jeans", Pants],
    ["Flat front trousers", Pants],
    ["Bubble skirt", Skirt],
    ["Slip skirt", Skirt],
    ["Blush heels for the bistro", Heel],
  ])("lets the garment a name ends on decide: %s", (name, icon) => {
    expect(iconFor(name)).toBe(icon);
  });

  it.each([
    ["Bikini top", Swimsuit],
    ["Swim shorts", Swimsuit],
    ["Pajama pants", Moon],
    ["Tank top", TankTop],
    ["Slip shorts", Shapewear],
    ["Knit hat", Beanie],
    ["Jumper cables", Plug],
    ["Blush brush", Hairbrush],
  ])("keeps the closer word where there is one: %s", (name, icon) => {
    expect(iconFor(name)).toBe(icon);
  });

  it("falls back to what it is given, or a box", () => {
    expect(iconFor("something odd")).toBe(Package);
    expect(iconFor("something odd", PACKING_ICONS.gear)).toBe(
      PACKING_ICONS.gear,
    );
  });
});

describe("the lookups", () => {
  it("cover every slot and packing category the app has", () => {
    expect(Object.keys(SLOT_ICONS)).toEqual([
      "beauty",
      "layer",
      "dress",
      "top",
      "bottom",
      "under",
      "shoes",
      "bag",
      "accessory",
      "extra",
    ]);
    expect(Object.keys(PACKING_ICONS).sort()).toEqual([
      "accessories",
      "beauty",
      "clothing",
      "documents",
      "electronics",
      "gear",
      "health",
      "other",
      "shoes",
      "toiletries",
    ]);
  });
});
