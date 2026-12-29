import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PackingCategory } from "@/lib/database.types";
import { slotFor } from "../garments";
import { PiecePicture } from "./piece-picture";

const drawn = (name: string, category: PackingCategory = "clothing") =>
  renderToStaticMarkup(
    <PiecePicture
      name={name}
      slot={slotFor({ name, category })}
      fallback="none"
    />,
  );

describe("the small picture of a piece", () => {
  it("shows a small thing as it lies in the bag", () => {
    for (const name of ["Red lipstick", "Hairbrush", "Nail polish", "Perfume"])
      expect(drawn(name, "beauty")).toMatch(/^<img /);
  });

  it("keeps clothes and jewelry as they are on the figure", () => {
    for (const name of ["Black turtleneck", "Gold hoops", "Pearl necklace"])
      expect(drawn(name)).toMatch(/^<svg /);
  });

  it("leaves the rest to the icon", () => {
    expect(drawn("Corkscrew", "other")).toBe("none");
  });
});
