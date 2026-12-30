import { describe, expect, it } from "vitest";
import { isCovered } from "./use-keyboard-up";

describe("telling a phone's keyboard", () => {
  const seen = (height: number, scale = 1) => ({ height, scale });

  it("is up when it takes a good part of the page", () => {
    expect(isCovered(844, seen(508))).toBe(true);
    expect(isCovered(568, seen(315))).toBe(true);
  });

  it("is not the browser's own bar, or the row above a real keyboard", () => {
    expect(isCovered(844, seen(844))).toBe(false);
    expect(isCovered(844, seen(760))).toBe(false);
    expect(isCovered(844, seen(789))).toBe(false);
  });

  it("is not a page zoomed in with two fingers", () => {
    expect(isCovered(844, seen(422, 2))).toBe(false);
  });

  it("is never up in a browser that can't tell", () => {
    expect(isCovered(844, null)).toBe(false);
    expect(isCovered(844, undefined)).toBe(false);
  });
});
