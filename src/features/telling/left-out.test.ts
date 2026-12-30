import { describe, expect, it } from "vitest";
import { leftOut } from "./left-out";

describe("what is in none of the rows", () => {
  it("is shown, wherever it was said", () => {
    const text =
      "Saturday breakfast at 9, then sledding at 11, massage at three and cards with Jo at eight";
    expect(leftOut(text, "breakfast at 9 sledding at 11")).toEqual([
      "massage at three",
      "cards with Jo at eight",
    ]);
    expect(
      leftOut(
        "breakfast at 9 sledding at 11 massage at 3",
        "Breakfast. Massage",
      ),
    ).toEqual(["sledding at 11"]);
  });

  it("is nothing where all of it came back, in other words too", () => {
    expect(
      leftOut(
        "Okay so Friday we ski, um, and then we're gonna get dinner around seven",
        "Skiing. Dinner",
      ),
    ).toEqual([]);
  });

  it("is no talk, and nothing that broke off", () => {
    expect(
      leftOut(
        "Museum on Saturday. I'm so excited! That would be great. And then go to the",
        "Museum",
      ),
    ).toEqual([]);
  });
});
