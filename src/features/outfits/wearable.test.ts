import { describe, expect, it } from "vitest";
import { guessCategory } from "@/features/packing/categories";
import { isWorn } from "./wearable";

const worn = (names: string) =>
  names
    .split("|")
    .filter((name) =>
      isWorn({ name, category: guessCategory(name), slot: null }),
    );

describe("what hangs in the closet", () => {
  it("is what she can have on or carry", () => {
    const names =
      "Black turtleneck|Snow boots|Umbrella|Reading glasses|Watch|Earrings|Jewelry|Backpack|Tote bag|Bathrobe|Ice skates|Helmet|Goggles|Swim goggles|Blanket scarf|Compression socks|Period underwear|Shapewear|Black bikini|Blonde wig|Red lipstick|Hair clips|Silk scrunchie|Doc Martens";
    expect(worn(names)).toEqual(names.split("|"));
  });

  it("is not what is only packed", () => {
    expect(
      worn(
        "Phone charger|Phone chargers|Curling iron|Blow dryer|Toothbrush|Sunscreen|Beach towels|Toiletry bag|Laundry bag|Garment bag|Makeup bag|Jewelry case|Shoe bag|Water bottle|Hand warmers|Lift pass|Ski poles|Travel pillow|Smartwatch charger|Insoles|Shoe cleaner|Laptop|Ring light|Passport holder|Fashion tape|Vitamins|Hairspray|Travel docs|Steamer|Books|Snacks|Wig cap|Contacts",
      ),
    ).toEqual([]);
  });

  it("is still a lipstick called “My usual”", () => {
    const own = { name: "My usual", category: "beauty", slot: null } as const;
    expect(isWorn({ ...own, look: { is: "Red lipstick" } })).toBe(true);
    expect(isWorn({ ...own, look: { is: "Toothbrush" } })).toBe(false);
  });

  it("is what someone gave a place on her, whatever it is called", () => {
    expect(
      isWorn({ name: "The blue one", category: "other", slot: "top" }),
    ).toBe(true);
    expect(
      isWorn({ name: "The blue one", category: "other", slot: null }),
    ).toBe(false);
  });
});
