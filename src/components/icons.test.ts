import {
  BatteryCharging,
  Glasses,
  HeartHandshake,
  Laptop,
  Package,
  Pill,
  Shirt,
  Toothbrush,
  Wheat,
} from "lucide-react";
import { describe, expect, it } from "vitest";
import {
  BlowDryer,
  Boot,
  Bra,
  Coat,
  Dress,
  Heel,
  iconFor,
  LitterBox,
  PACKING_ICONS,
  Pants,
  PetBowl,
  Pouch,
  Shapewear,
  SLOT_ICONS,
  Sock,
  Sunglasses,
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
