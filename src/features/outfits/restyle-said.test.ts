import { describe, expect, it } from "vitest";
import type { PackingItem } from "@/lib/database.types";
import { restyleSaid } from "./restyle-said";

const piece = (name: string, category = "clothing") =>
  ({ id: name, name, category, slot: null, look: null }) as PackingItem;

const jeans = piece("Blue jeans");
const top = piece("White turtleneck");
const dress = piece("Black dress");
const boots = piece("Brown boots", "shoes");
const closet = [dress, jeans, top, boots, piece("Black jeans")];
const wearing = { worn: [jeans, top], closet };

describe("restyleSaid", () => {
  it.each([
    ["make the jeans black", "Blue jeans", "Black jeans"],
    ["Make my jeans black.", "Blue jeans", "Black jeans"],
    ["change the jeans to black", "Blue jeans", "Black jeans"],
    ["can you turn the turtleneck red", "White turtleneck", "Red turtleneck"],
    ["make the white turtleneck red", "White turtleneck", "Red turtleneck"],
    // Not on her, but in the closet.
    ["make the black dress red velvet", "Black dress", "Red velvet dress"],
    ["please make the boots black", "Brown boots", "Black boots"],
  ])("“%s” changes %s", (said, id, name) => {
    expect(restyleSaid(said, wearing)).toMatchObject({ id, name });
  });

  it("takes “it” for the piece that was tapped", () => {
    expect(restyleSaid("make it green", { ...wearing, it: top })).toMatchObject(
      { id: "White turtleneck", name: "Green turtleneck" },
    );
    expect(restyleSaid("make it green", wearing)).toHaveProperty("why");
  });

  it.each([
    "make the jeans blue",
    "make the kimono red",
    "make the jeans happy",
  ])("“%s” says why nothing changes, and adds no such piece", (said) => {
    expect(restyleSaid(said, wearing)).toHaveProperty("why");
  });

  it.each([
    "Black jeans",
    "Makeup bag",
    "Change of clothes",
    "red dress with heels",
    "jeans, black top",
  ])("“%s” is something to add", (said) => {
    expect(restyleSaid(said, wearing)).toBeNull();
  });
});
