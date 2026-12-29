import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { expect, it } from "vitest";
import { MAP_STYLE } from "./map-style";

it("is a drawing the map can read", () => {
  expect(validateStyleMin(MAP_STYLE).map(({ message }) => message)).toEqual([]);
});

it("asks only the free map service, for the world and for letters", () => {
  const { sources, glyphs } = MAP_STYLE;
  expect(
    JSON.stringify({ sources, glyphs }).match(/https:\/\/[^/"]+/g),
  ).toEqual(["https://tiles.openfreemap.org", "https://tiles.openfreemap.org"]);
});
