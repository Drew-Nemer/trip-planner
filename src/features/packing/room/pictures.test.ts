import { describe, expect, it } from "vitest";
import { BAG_COLORS, BAG_KINDS, type BagKind } from "../bags";
import { openBag } from "./pictures";

const kinds = Object.keys(BAG_KINDS) as BagKind[];

describe("openBag", () => {
  it.each(kinds)("has a picture of an open %s in every color", (kind) => {
    for (const color of [null, ...Object.keys(BAG_COLORS)]) {
      const { tall, wide } = openBag({ kind, color });
      expect(tall, `${color}, on a phone`).toBeDefined();
      expect(wide, `${color}, on a computer`).toBeDefined();
    }
  });

  it("opens a bag as itself, and what has no picture of its own as a case", () => {
    const file = (kind: string, color: string | null) =>
      JSON.stringify(openBag({ kind, color }).tall);
    expect(file("tote", null)).toContain("tote-tall-plain");
    expect(file("duffel", "rose")).toContain("duffel-tall-rose");
    expect(file("suitcase", "a color of long ago")).toContain(
      "case-tall-leather",
    );
    expect(file("toiletry", "teal")).toContain("case-tall-teal");
  });
});
