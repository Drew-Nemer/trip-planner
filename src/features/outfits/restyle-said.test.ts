import { describe, expect, it } from "vitest";
import type { PackingItem } from "@/lib/database.types";
import { restyleSaid } from "./restyle-said";

const piece = (name: string, category = "clothing") =>
  ({ id: name, name, category, slot: null, look: null }) as PackingItem;

const jeans = piece("Blue jeans");
const top = piece("White turtleneck");
const jacket = piece("Red ski jacket");
const boots = piece("Brown boots", "shoes");
const closet = [
  piece("Black dress"),
  jeans,
  top,
  jacket,
  boots,
  piece("Black jeans"),
  piece("Uggs", "shoes"),
  piece("Hoodies"),
  piece("Grey sweater"),
];
const wearing = { worn: [jeans, top, jacket, boots], closet };

/** "Blue jeans > Black jeans", "off Brown boots", or why not. */
const read = (said: string, it?: PackingItem) => {
  const read = restyleSaid(said, { ...wearing, it });
  if (!read || "why" in read) return read && "why";
  return [
    ...read.restyled.map(({ was, name }) => `${was} > ${name}`),
    ...read.off.map(({ name }) => `off ${name}`),
    ...read.on.map(({ name }) => `on ${name}`),
  ].join(", ");
};

const BLACK = "Blue jeans > Black jeans";

describe("restyleSaid", () => {
  it.each([
    "make the jeans black",
    "Make my jeans black.",
    "make jeans black",
    "change the jeans to black",
    "change the jeans to black instead of blue",
    "change the color of the jeans to black",
    "um can you make the jeans black",
    "actually, make the jeans black please",
  ])("“%s” makes the jeans black", (said) => {
    expect(read(said)).toBe(BLACK);
  });

  it.each([
    ["can you turn the turtleneck red", "White turtleneck > Red turtleneck"],
    ["make the white turtleneck red", "White turtleneck > Red turtleneck"],
    // Not on her, but in the closet.
    ["make the black dress red velvet", "Black dress > Red velvet dress"],
    ["make both boots black", "Brown boots > Black boots"],
    ["make my coat black", "Red ski jacket > Black ski jacket"],
  ])("“%s” gives %s", (said, changed) => {
    expect(read(said)).toBe(changed);
  });

  it.each([
    "make the jeans black and the boots white",
    "make the jeans black, the boots white",
    "make the jeans black and make the boots white",
    "make the jeans black and then change the boots to white",
  ])("“%s” is about both", (said) => {
    expect(read(said)).toBe(`${BLACK}, Brown boots > White boots`);
  });

  it("gives one color to both that are named", () => {
    expect(read("make the jeans and the turtleneck black")).toBe(
      "White turtleneck > Black turtleneck, Blue jeans > Black jeans",
    );
    // It is red already, and the boots are something else.
    expect(read("make the jacket red and the boots black")).toBe("why");
  });

  it("takes “it” for the piece that was tapped", () => {
    const green = "White turtleneck > Green turtleneck";
    expect(read("make it green", top)).toBe(green);
    expect(read("make it a green one", top)).toBe(green);
    expect(read("make it green")).toBe("why");
  });

  it.each([
    ["take off the jacket", "off Red ski jacket"],
    ["take the jacket off", "off Red ski jacket"],
    ["remove the boots", "off Brown boots"],
    [
      "take off the jacket and the boots",
      "off Red ski jacket, off Brown boots",
    ],
    [
      "take off the jacket and make the jeans black",
      `${BLACK}, off Red ski jacket`,
    ],
  ])("“%s” is %s", (said, done) => {
    expect(read(said)).toBe(done);
  });

  it.each([
    ["change the boots to the uggs", "off Brown boots, on Uggs"],
    ["change the boots to uggs", "off Brown boots, on Uggs"],
    ["change my boots for my uggs please", "off Brown boots, on Uggs"],
    ["swap the boots for the uggs", "off Brown boots, on Uggs"],
    ["switch out the shoes for the uggs", "off Brown boots, on Uggs"],
    ["change the jeans to the black ones", "off Blue jeans, on Black jeans"],
    ["change the jeans to the black jeans", "off Blue jeans, on Black jeans"],
    ["change the jacket to a hoodie", "off Red ski jacket, on Hoodies"],
    [
      "replace the turtleneck with one of the sweaters",
      "off White turtleneck, on Grey sweater",
    ],
    ["swap the top for the dress", "off White turtleneck, on Black dress"],
    ["the uggs instead of the boots", "off Brown boots, on Uggs"],
    [
      "I'm wearing one of the sweaters instead of the turtleneck.",
      "off White turtleneck, on Grey sweater",
    ],
    ["put on the uggs instead of the boots", "off Brown boots, on Uggs"],
    // Nothing on her is called that, so it only goes on.
    ["swap the sandals for the uggs", "on Uggs"],
    [
      "swap the boots for the uggs and the jeans for the black ones",
      "off Brown boots, off Blue jeans, on Uggs, on Black jeans",
    ],
    [
      "change the boots to the uggs and the jeans to black",
      `${BLACK}, off Brown boots, on Uggs`,
    ],
    [
      "change the jeans to black and the boots to the uggs",
      `${BLACK}, off Brown boots, on Uggs`,
    ],
    ["change the boots to the uggs for dinner", "off Brown boots, on Uggs"],
    // The one she has on makes room, whichever is said first.
    ["swap the boots and the uggs", "off Brown boots, on Uggs"],
    ["swap the uggs and the boots", "off Brown boots, on Uggs"],
    ["switch the uggs with my boots please", "off Brown boots, on Uggs"],
    [
      "take off the jacket and change the boots to the uggs",
      "off Red ski jacket, off Brown boots, on Uggs",
    ],
    [
      "swap the boots for the uggs and the turtleneck",
      "off Brown boots, on Uggs, on White turtleneck",
    ],
  ])("“%s” is %s, and nothing gets a new name", (said, done) => {
    expect(read(said)).toBe(done);
  });

  it("swaps one she isn't wearing for one that is on her", () => {
    const uggs = closet.filter(({ name }) => name === "Uggs");
    const swap = (said: string) =>
      restyleSaid(said, { worn: [...uggs, jeans], closet });
    expect(swap("change the uggs to the brown boots")).toEqual({
      restyled: [],
      off: uggs,
      on: [boots],
    });
    expect(swap("make the uggs black")).toMatchObject({
      restyled: [{ name: "Black Uggs", was: "Uggs" }],
    });
  });

  it("knows a piece by a name of her own", () => {
    const fluffy = {
      ...piece("The fluffy one"),
      slot: "layer",
      look: { is: "White faux fur coat" },
    } as PackingItem;
    const say = (said: string) =>
      restyleSaid(said, { worn: [fluffy, boots], closet: [fluffy, ...closet] });
    expect(say("make the fluffy one black")).toMatchObject({
      restyled: [
        { name: "The fluffy one", look: { is: "Black faux fur coat" } },
      ],
    });
    expect(say("change the fluffy one to the hoodie")).toMatchObject({
      off: [fluffy],
      on: [{ name: "Hoodies" }],
    });
  });

  it.each([
    ["change the boots to tall boots", "Brown boots > Brown knee-high boots"],
    ["change the shirt to long sleeve", "White turtleneck > White crewneck"],
    ["change the jeans to wide leg", "Blue jeans > Blue wide-leg jeans"],
    ["change the dress to a red one", "Black dress > Red dress"],
    ["change the dress to a long red dress", "Black dress > Red maxi dress"],
  ])("“%s” still says how it looks: %s", (said, done) => {
    expect(read(said)).toBe(done);
  });

  it.each([
    "make the jeans blue",
    "change the boots to the brown boots",
    "swap the boots for the uggs and the jacket for the kimono",
    "make the kimono red",
    "make the jeans happy",
    "make the jeans",
    "make everything black",
    "make the red sweater blue",
    "make the jacket for dinner",
    "make the whole outfit black",
    "take off the dress",
    "swap the boots",
    "switch out the boots please",
    "swap the boots and the kimono",
    // Both are on her.
    "swap the jeans and the boots",
    "make the jeans black with white boots",
    "make the jeans black and add a red scarf",
  ])("“%s” says why, and neither changes nor adds a thing", (said) => {
    expect(read(said)).toBe("why");
  });

  it.each([
    "Black jeans",
    "Makeup bag",
    "make up bag",
    "makeup remover",
    "Change of clothes",
    "The North Face jacket",
    "red dress with heels",
    "jeans, black top",
    "add black jeans",
    "I want the black velvet dress",
    // Only what starts with a word for changing touches what is there.
    "I want the jeans to be black",
    "I want the red dress to be for dinner",
    "the jeans should be black",
    "the turtleneck is in the bag",
    "can the jeans be black instead",
    "I want my red sweater in there too",
    "I need the black boots in the bag",
    "I want my black dress in the suitcase",
    "I want my wool coat in there",
    "I want the turtleneck in there",
    "I need my white turtleneck",
    "I'd like to wear the black dress",
    "can I bring the green boots",
    "swap the jeans for black pants",
    // Another garment, and none she has: her boots stay her boots.
    "change the boots to red heels",
    "change the jeans to a skirt",
    "change the boots to the red cowboy boots",
    "a red scarf instead of the jacket",
    "swap the boots for the uggs and the beret",
    "off the shoulder top",
    "I'm wearing the red dress with boots",
  ])("“%s” is something to add", (said) => {
    expect(read(said)).toBeNull();
  });
});
