import { describe, expect, test } from "vitest";
import { objectNamed, objectOf } from "./objects";

/** Outside the app, an imported picture is just its address. */
const drawingOf = (name: string) =>
  String(objectNamed(name)?.image).match(/thing-([a-z-]+)/)?.[1];

describe("objectNamed", () => {
  test.each([
    ["Umbrella", "umbrella"],
    ["Phone", "phone"],
    ["Phone charger", "charger"],
    ["iPad charger", "charger"],
    ["iPad", "tablet"],
    ["iPhone", "phone"],
    ["Computer", "laptop"],
    ["Phone tripod", "tripod"],
    ["Second tripod", "tripod"],
    ["Phone stand", "tripod"],
    ["Selfie stick", "selfiestick"],
    ["Small light", "light"],
    ["Ring light", "light"],
    ["Camera", "camera"],
    ["Camera lens", "lens"],
    ["Contact lens case", "contacts"],
    ["Memory card", "memorycard"],
    ["Portable charger", "powerbank"],
    ["Portable charger block", "powerbank"],
    ["Charging blocks", "chargeblock"],
    ["Wall charger", "chargeblock"],
    ["Cables", "cable"],
    ["Charging cable", "cable"],
    ["Allergy pills", "pills"],
    ["Pill organizer", "pillweek"],
    ["Glasses case", "glassescase"],
    ["Reading glasses", "glasses"],
    ["Lip balm", "lipbalm"],
    ["Hairbrush", "hairbrush"],
    ["Dry shampoo", "hairspray"],
    ["Boarding pass", "papers"],
    ["ID", "idcard"],
    ["Zip bag for liquids", "shampoo"],
    ["Bag for wet things", "laundrybag"],
    ["Sleeping bag", "blanket"],
    ["Fashion tape", "bandaids"],
    ["Jumper cables", "charger"],
    ["Charger for watch", "charger"],
    ["Panty liners", "period"],
    ["Key ring", "key"],
    ["Makeup bag", "makeup"],
    ["Makeup brush set", "makeup"],
    ["Hair ties", "hairties"],
    ["Gift wrap", "gift"],
    ["Daypack", "backpack"],
    ["Wig", "hairbrush"],
    ["Wig brush", "hairbrush"],
    ["Satin bonnet", "hairbrush"],
    ["Water", "water-bottle"],
  ])("%s is drawn as %s", (name, drawing) => {
    expect(drawingOf(name)).toBe(drawing);
  });

  test.each([
    "Sun glasses",
    "Prescription sunglasses",
    "Swim goggles",
    "Dress shoes",
    "Black dress",
    "Ski jacket",
    "Lucky stone",
  ])("%s has no small drawing", (name) => {
    expect(drawingOf(name)).toBeUndefined();
  });
});

describe("clothes keep their own drawing", () => {
  test.each([
    "Cable knit sweater",
    "Cable-knit cardigan",
    "White cotton t-shirt",
    "Cotton socks",
    "Cotton-linen shorts",
    "Organic cotton bra",
    "Chocolate suede boots",
    "Candy pink sweater",
    "Blush silk blouse",
    "Powder blue scarf",
    "Black Watch plaid skirt",
    "Blanket scarf",
    "Bandage dress",
    "Torch red dress",
    "Pillbox hat",
    "Ring belt",
    "Stud leather jacket",
    "Boots in chocolate",
    "Sweater, cable knit",
    "Camera bag",
    "Phone crossbody",
  ])("%s", (name) => {
    expect(drawingOf(name)).toBeUndefined();
  });
});

test("what a name says nothing about is drawn as its kind", () => {
  expect(objectOf("health")).toBeDefined();
  expect(objectOf("clothing")).toBeUndefined();
  // An ice scraper is no headlamp.
  expect(objectOf("gear")).toBeUndefined();
});
