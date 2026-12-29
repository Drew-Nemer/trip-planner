import { describe, expect, it } from "vitest";
import { detailsFor, detailTags } from "./details";
import { forWhom, withWhom } from "./gift";
import { parseQuickAdd } from "./quick-add";

describe("who a gift is for", () => {
  it("is read from the line", () => {
    expect(
      withWhom(parseQuickAdd("maple syrup for Dad, 2 mugs for my mom")),
    ).toEqual([
      { name: "Maple syrup", quantity: 1, for: "Dad" },
      { name: "Mugs", quantity: 2, for: "My mom" },
    ]);
  });
  it("is left alone when it is a use, a time or a place", () => {
    for (const name of [
      "Ceramic mug",
      "Snacks for the train",
      "Wine for later",
      "Candle for the living room",
      "Cheese for dinner",
      "For Dad",
    ]) {
      expect(forWhom(name)).toEqual({ name, for: null });
    }
  });
  it("fits any kind of thing and says so on its row", () => {
    const details = detailsFor("other", { for: "Dad" });
    expect(details).toEqual({ for: "Dad" });
    expect(detailTags({ category: "other", details })).toEqual(["For Dad"]);
  });
});
