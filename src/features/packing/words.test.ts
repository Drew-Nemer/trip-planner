import { describe, expect, it } from "vitest";
import { parseQuickAdd } from "./quick-add";
import { fileItem } from "./words";

const typed = (line: string) => parseQuickAdd(line).map(({ name }) => name);
const filed = (name: string) => {
  const { category, kind } = fileItem(name);
  return `${category}/${kind}`;
};

describe("clothes by the name of a brand", () => {
  it.each([
    ["Black turtleneck", "clothing/tops"],
    ["Fashion Nova jeans", "clothing/bottoms"],
    ["Fashion Nova dress", "clothing/dresses"],
    ["Uggs", "shoes/shoes"],
    ["Ugg slippers", "shoes/shoes"],
    ["Levi's", "clothing/bottoms"],
    ["White Air Force 1s", "shoes/shoes"],
    ["Zara blazer", "clothing/layers"],
    ["Oh Polly dress", "clothing/dresses"],
    ["Brown Dr. Martens", "shoes/shoes"],
  ])("files %s under %s, and keeps its name", (name, kind) => {
    expect(filed(name)).toBe(kind);
    expect(typed(name)).toEqual([name]);
  });

  it("knows a brand of clothes without what it is", () => {
    expect(fileItem("Skims").category).toBe("clothing");
  });

  it("takes no number and no second thing from a brand's name", () => {
    expect(parseQuickAdd("Nine West boots")).toEqual([
      { name: "Nine West boots", quantity: 1 },
    ]);
    expect(typed("H and M sweater and jeans")).toEqual([
      "H and M sweater",
      "Jeans",
    ]);
  });

  it("parts them when they are said in one breath", () => {
    expect(
      typed("black turtleneck Fashion Nova jeans my Uggs and the red top"),
    ).toEqual(["Black turtleneck", "Fashion Nova jeans", "Uggs", "Red top"]);
    expect(typed("Zara top Levi's Nike sneakers")).toEqual([
      "Zara top",
      "Levi's",
      "Nike sneakers",
    ]);
    expect(typed("Skims bodysuit")).toEqual(["Skims bodysuit"]);
  });
});

describe("electronics as people call them", () => {
  it.each([
    "iPhone",
    "Computer",
    "iPad",
    "Tall tripod",
    "Phone tripod",
    "Selfie stick",
    "Ring light",
    "Camera lens",
    "Memory cards",
    "Charger block",
    "Charging brick",
    "Power bank",
    "Portable charger",
  ])("knows %s", (name) => {
    expect(fileItem(name).category).toBe("electronics");
    expect(typed(name)).toEqual([name]);
  });

  it("parts them when they are said in one breath", () => {
    expect(typed("my iPhone computer iPad and phone tripod")).toEqual([
      "iPhone",
      "Computer",
      "iPad",
      "Phone tripod",
    ]);
    expect(typed("charger block power bank and cables")).toEqual([
      "Charger block",
      "Power bank",
      "Cables",
    ]);
    expect(typed("iPhone and iPad")).toEqual(["iPhone", "iPad"]);
    expect(typed("iPhone iPad")).toEqual(["iPhone", "iPad"]);
    expect(typed("laptop computer")).toEqual(["Laptop computer"]);
  });
});
