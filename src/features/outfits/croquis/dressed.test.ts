import { describe, expect, it } from "vitest";
import type { Slot } from "../garments";
import { type Look, lookFor } from "./croquis";
import { plainFor } from "./dressed";

const looks = (...pieces: [name: string, slot: Slot][]) =>
  pieces
    .map(([name, slot]) => lookFor(name, slot))
    .filter((look): look is Look => look !== null);
const plain = (...pieces: [name: string, slot: Slot][]) =>
  plainFor(looks(...pieces)).map(({ draw }) => draw);

describe("plainFor", () => {
  it("puts a tee over jeans and trousers under a sweater", () => {
    expect(plain(["blue jeans", "bottom"])).toEqual(["top"]);
    expect(plain(["black turtleneck", "top"])).toEqual(["pants"]);
  });

  it("dresses someone with nothing on, or only shoes, a bag or underwear", () => {
    expect(plain()).toEqual(["top", "pants"]);
    expect(plain(["snow boots", "shoes"], ["brown tote", "bag"])).toEqual([
      "top",
      "pants",
    ]);
    expect(plain(["black bra", "under"])).toEqual(["top", "pants"]);
  });

  it("adds nothing to a whole look", () => {
    expect(plain(["red dress", "dress"])).toEqual([]);
    expect(plain(["black jumpsuit", "dress"])).toEqual([]);
    expect(plain(["black bikini", "dress"])).toEqual([]);
    expect(plain(["white tee", "top"], ["blue jeans", "bottom"])).toEqual([]);
  });

  it("adds only what a swimsuit in two parts lacks", () => {
    expect(plain(["bikini bottoms", "bottom"])).toEqual(["top"]);
    expect(plain(["bikini top", "top"], ["bikini bottoms", "bottom"])).toEqual(
      [],
    );
  });

  it("leaves a jacket done up over nothing, but not one with lapels", () => {
    const jeans: [string, Slot] = ["blue jeans", "bottom"];
    expect(plain(["brown leather jacket", "layer"], jeans)).toEqual([]);
    expect(plain(["black blazer", "layer"], jeans)).toEqual(["top"]);
  });

  it("keeps tights in sight", () => {
    expect(plain(["black sweater", "top"], ["black tights", "under"])).toEqual([
      "skirt",
    ]);
  });
});
