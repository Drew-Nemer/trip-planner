import { describe, expect, it } from "vitest";
import { HEADINGS, headingOf, underHeadings } from "./headings";
import { fileItem } from "./words";

describe("headingOf", () => {
  it.each([
    ...[
      "Hot comb",
      "Flat iron",
      "Curling wand",
      "Blow dryer",
      "Rollers",
      "Hairspray",
      "Dry shampoo",
      "Edge control",
      "Leave-in",
      "Shampoo",
      "Claw clips",
      "Hair ties",
      "Bonnet",
      "Wig cap",
    ].map((name) => [name, "Hair"]),
    ...["Foundation", "Makeup remover", "Makeup wipes", "Lip gloss"].map(
      (name) => [name, "Makeup"],
    ),
    ...["Cleanser", "Moisturizer", "Sunscreen", "Face wipes"].map((name) => [
      name,
      "Skin",
    ]),
    ["Toothbrush", "Toiletries"],
    ["Shower gel", "Toiletries"],
    ["Perfume", "Beauty"],
  ])("puts %s under %s", (name, heading) => {
    expect(headingOf(name).label).toBe(heading);
  });

  // A wrong guess is worse than none.
  it.each([
    "Shot glasses",
    "Wine glasses",
    "Knee pads",
    "Binder clips",
    "Energy gels",
    "Dish soap",
    "Tea towel",
    "Bottle of wine",
    "Maple syrup",
    "Maple cream",
    "Peanut butter",
    "Olive oil",
    "Trash bags",
    "Snow globe",
    "Birthday card",
    "Souvenir",
    "Thingamajig",
  ])("leaves %s under Other", (name) => {
    expect(headingOf(name).label).toBe("Other");
  });

  it("goes by the category someone chose", () => {
    expect(headingOf("Thingamajig", "beauty").key).toBe("beauty");
    expect(headingOf("Hot comb", "gear").key).toBe("gear");
  });
});

it("shows each heading once, in the order of a list, and none that is empty", () => {
  const items = [
    "Mascara",
    "Thingamajig",
    "Shampoo",
    "Hot comb",
    "Passport",
  ].map((name) => ({ name, category: fileItem(name).category }));
  expect(
    underHeadings(items).map(({ label, items }) => [
      label,
      items.map(({ name }) => name),
    ]),
  ).toEqual([
    [HEADINGS.documents, ["Passport"]],
    [HEADINGS.hair, ["Shampoo", "Hot comb"]],
    [HEADINGS.makeup, ["Mascara"]],
    [HEADINGS.other, ["Thingamajig"]],
  ]);
});
