import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KIT } from "./catalog";
import { SWATCHES, tintFor } from "./swatches";

/** The list Drew gave on 2026-12-28, in Drew's order. "Stackless" is read as steppers. */
const ASKED = [
  "Accordions",
  "Color picker",
  "Carousels",
  "Banners",
  "Progress indicators",
  "Side navigation",
  "Skeleton",
  "Steppers",
  "Status dots",
  "Top navigation bar",
  "Coaching marks",
  "Context menu",
  "Dialogs",
  "Full screen overlay",
  "Dropdown menu",
  "Navigation menu",
  "Popover",
  "Toast",
  "Tooltips",
  "Avatar",
  "Icon",
  "Logo",
  "Photos",
];

describe("the catalog", () => {
  it("answers every element that was asked for", () => {
    const answered = KIT.map((entry) => entry.asked);
    expect(ASKED.filter((name) => !answered.includes(name))).toEqual([]);
  });

  it("gives each entry its own anchor", () => {
    const ids = KIT.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("names only files that exist", () => {
    const missing = KIT.flatMap((entry) => entry.files).filter(
      (file) => !existsSync(file),
    );
    expect(missing).toEqual([]);
  });

  it("points at code for everything it calls built", () => {
    const empty = KIT.filter(
      (entry) =>
        ["had", "improved", "new"].includes(entry.verdict) &&
        entry.files.length === 0,
    );
    expect(empty.map((entry) => entry.id)).toEqual([]);
  });
});

describe("swatches", () => {
  it("leaves out red and teal, which mean something else in the app", () => {
    const tints = SWATCHES.map((swatch) => swatch.tint).join(" ");
    expect(tints).not.toMatch(/tint-(red|rose|teal)-/);
  });

  it("finds a saved color, and stays quiet for one it does not know", () => {
    expect(tintFor("pink")).toBe("tint-pink-600");
    expect(tintFor("mauve")).toBe("tint-stone-500");
    expect(tintFor(null)).toBe("tint-stone-500");
  });
});
