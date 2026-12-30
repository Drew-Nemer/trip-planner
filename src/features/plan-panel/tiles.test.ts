import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { layMap } from "./tiles";

const box = { width: 370, height: 262 };
const margin = { x: 60, top: 70, bottom: 60 };
const stowe = { lat: 44.4654, lon: -72.6874 };

describe("layMap", () => {
  it("asks for the squares around the place", () => {
    // Stowe, Vermont, by the formula on OpenStreetMap's own wiki.
    const { tiles, spots } = layMap([stowe], box, margin);
    expect(tiles.map((tile) => tile.src)).toContain(
      "https://tile.openstreetmap.org/15/9767/11855.png",
    );
    expect(tiles.length).toBeLessThanOrEqual(6);
    // In the middle of what the pictures and buttons leave free.
    expect(spots).toEqual([{ left: 185, top: 136 }]);
  });

  it("covers the whole box and nothing outside it", () => {
    for (const lon of [-72.7, 0, 13.4, 151.2]) {
      const { tiles } = layMap([{ lat: 44.47, lon }], box, margin);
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

  it("goes far enough back to show both ends of a journey", () => {
    const boston = { lat: 42.352, lon: -71.055 };
    const newYork = { lat: 40.752, lon: -73.994 };
    for (const ends of [
      [boston, newYork],
      [stowe, { lat: 44.53, lon: -72.78 }],
    ]) {
      const { spots } = layMap(ends, box, margin);
      for (const { left, top } of spots) {
        expect(left).toBeGreaterThanOrEqual(margin.x - 1);
        expect(left).toBeLessThanOrEqual(box.width - margin.x + 1);
        expect(top).toBeGreaterThanOrEqual(margin.top - 1);
        expect(top).toBeLessThanOrEqual(box.height - margin.bottom + 1);
      }
    }
  });

  it("goes around the world's edge and stops at the poles", () => {
    const fiji = layMap([{ lat: -17, lon: 179.999 }], box, margin);
    expect(fiji.tiles.map((tile) => tile.src).join(" ")).toContain("/15/0/");
    const pole = layMap([{ lat: 85.05, lon: 0 }], box, margin);
    for (const { src } of pole.tiles) expect(src).toMatch(/\/15\/\d+\/\d+\./);
  });
});

describe("asking for the squares", () => {
  it("names the app, which the map's server insists on", () => {
    // The rest of the site sends no address at all, see next.config.ts.
    const source = readFileSync(
      new URL("./plan-map.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain('referrerPolicy="origin"');
    expect(source).toContain("© OpenStreetMap contributors");
  });
});
