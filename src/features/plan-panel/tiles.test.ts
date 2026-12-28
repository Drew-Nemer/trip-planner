import { describe, expect, it } from "vitest";
import { tilesFor } from "./tiles";

const box = { width: 370, height: 188 };
const middle = { left: 185, top: 94 };

describe("tilesFor", () => {
  it("asks for the squares around the place", () => {
    // Stowe, Vermont, by the formula on OpenStreetMap's own wiki.
    const tiles = tilesFor({ lat: 44.4654, lon: -72.6874 }, 15, box, middle);
    expect(tiles.map((tile) => tile.src)).toContain(
      "https://tile.openstreetmap.org/15/9767/11855.png",
    );
    expect(tiles.length).toBeLessThanOrEqual(6);
  });

  it("covers the whole box and nothing outside it", () => {
    for (const lon of [-72.7, 0, 13.4, 151.2]) {
      const tiles = tilesFor({ lat: 44.47, lon }, 15, box, middle);
      expect(Math.min(...tiles.map((tile) => tile.left))).toBeLessThanOrEqual(
        0,
      );
      expect(Math.min(...tiles.map((tile) => tile.top))).toBeLessThanOrEqual(0);
      const right = Math.max(...tiles.map((tile) => tile.left + 256));
      const bottom = Math.max(...tiles.map((tile) => tile.top + 256));
      expect(right).toBeGreaterThanOrEqual(box.width);
      expect(bottom).toBeGreaterThanOrEqual(box.height);
      for (const tile of tiles) {
        expect(tile.left).toBeLessThan(box.width);
        expect(tile.left).toBeGreaterThan(-256);
        expect(tile.top).toBeLessThan(box.height);
        expect(tile.top).toBeGreaterThan(-256);
      }
    }
  });

  it("goes around the world's edge and stops at the poles", () => {
    const fiji = tilesFor({ lat: -17, lon: 179.999 }, 15, box, middle);
    expect(fiji.map((tile) => tile.src).join(" ")).toContain("/15/0/");
    const pole = tilesFor({ lat: 85.05, lon: 0 }, 1, box, middle);
    for (const { src } of pole) expect(src).toMatch(/\/1\/[01]\/[01]\.png$/);
  });
});
