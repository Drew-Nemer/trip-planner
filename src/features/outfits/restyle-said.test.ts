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
];
const wearing = { worn: [jeans, top, jacket, boots], closet };

/** "Blue jeans > Black jeans", "off Brown boots", or why not. */
const read = (said: string, it?: PackingItem) => {
  const read = restyleSaid(said, { ...wearing, it });
  if (!read || "why" in read) return read && "why";
  return [
    ...read.restyled.map(({ was, name }) => `${was} > ${name}`),
    ...read.off.map(({ name }) => `off ${name}`),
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
    "I want the jeans to be black",
    "I want the color of the jeans to be black",
    "the jeans should be black",
    "can the jeans be black instead",
  ])("“%s” makes the jeans black", (said) => {
    expect(read(said)).toBe(BLACK);
  });

  it.each([
    ["can you turn the turtleneck red", "White turtleneck > Red turtleneck"],
    ["make the white turtleneck red", "White turtleneck > Red turtleneck"],
    // Not on her, but in the closet.
    ["make the black dress red velvet", "Black dress > Red velvet dress"],
    ["make both boots black", "Brown boots > Black boots"],
    ["the ski jacket is actually blue", "Red ski jacket > Blue ski jacket"],
    ["make my coat black", "Red ski jacket > Black ski jacket"],
    ["I want the boots in black", "Brown boots > Black boots"],
    ["I want the jacket to be dark blue", "Red ski jacket > Blue ski jacket"],
    ["I want the black dress to be velvet", "Black dress > Black velvet dress"],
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
    ["delete the jeans", "off Blue jeans"],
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
    "make the jeans blue",
    "make the kimono red",
    "make the jeans happy",
    "make the jeans",
    "make everything black",
    "I want the red dress to be for dinner",
    "I want the jeans to be for dinner",
    "the black dress is for saturday",
    "the turtleneck is in the bag",
    "make the red sweater blue",
    "make the jacket for dinner",
    "make the whole outfit black",
    "take off the dress",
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
    "I want my red sweater in there too",
    "I need the black boots in the bag",
    "I want my black dress in the suitcase",
    "I want my wool coat in there",
    "I want the turtleneck in there",
    "I need my white turtleneck",
    "I'd like to wear the black dress",
    "can I bring the green boots",
    "swap the jeans for black pants",
    "off the shoulder top",
    "I'm wearing the red dress with boots",
  ])("“%s” is something to add", (said) => {
    expect(read(said)).toBeNull();
  });
});
