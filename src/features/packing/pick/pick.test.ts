import { describe, expect, it } from "vitest";
import { afterWord, type Pickable, turned, wordFor } from "./pick";

const thing = (id: string, more: Partial<Pickable> = {}): Pickable => ({
  id,
  name: id,
  picture: null,
  ...more,
});
const clothes = { things: ["fleece", "jeans", "scarf"].map((id) => thing(id)) };

describe("a tap on a thing", () => {
  it("picks it, and a second one leaves it", () => {
    expect(turned(["jeans"], "scarf")).toEqual(["jeans", "scarf"]);
    expect(turned(["jeans", "scarf"], "jeans")).toEqual(["scarf"]);
  });
});

describe("the word beside a heading", () => {
  it("offers what changes most", () => {
    expect(wordFor(clothes, [])).toBe("All");
    expect(wordFor(clothes, ["jeans"])).toBe("All");
    expect(wordFor(clothes, ["jeans", "scarf"])).toBe("None");
    expect(wordFor(clothes, ["fleece", "jeans", "scarf"])).toBe("None");
  });

  it("isn't there for a single thing", () => {
    expect(wordFor({ things: [thing("tripod")] }, [])).toBeNull();
  });

  it("picks everything, or nothing, and leaves other headings alone", () => {
    expect(afterWord(clothes, ["mug", "jeans"])).toEqual([
      "mug",
      "fleece",
      "jeans",
      "scarf",
    ]);
    expect(afterWord(clothes, ["mug", "jeans", "scarf"])).toEqual(["mug"]);
  });

  it("passes over what is on the list already", () => {
    const some = {
      things: [thing("fleece", { isListed: true }), thing("jeans")],
    };
    expect(wordFor(some, [])).toBeNull();
    const more = { things: [...some.things, thing("scarf")] };
    expect(afterWord(more, [])).toEqual(["jeans", "scarf"]);
  });
});
