import { describe, expect, it } from "vitest";
import { fitName, wordWidth } from "./fitting";

describe("fitName", () => {
  const phone = { width: 104, beside: 31, size: 12.5 };

  it("keeps the picture beside a name that fits", () => {
    expect(fitName("Lunch by the lake", phone)).toMatchObject({
      withMark: true,
      size: 12.5,
      isCut: false,
    });
  });

  it("leaves the picture out before it makes the letters smaller", () => {
    expect(
      fitName("Coffee, and a pastry", { ...phone, width: 61 }),
    ).toMatchObject({
      withMark: false,
      size: 12.5,
      isCut: false,
    });
  });

  it("writes a long word smaller, so that it is not broken", () => {
    const { withMark, size, isCut } = fitName("Baseball game", {
      width: 50,
      beside: 0,
      size: 12.5,
    });
    expect({ withMark, isCut }).toEqual({ withMark: true, isCut: false });
    expect(size).toBeLessThan(12.5);
    expect(wordWidth("Baseball") * size).toBeLessThanOrEqual(50);
  });

  it("leaves room for the faces in front of the first word", () => {
    const alone = { width: 92, beside: 0, size: 12.5 };
    expect(fitName("Lunch out", alone).isShort).toBe(true);
    expect(fitName("Lunch out", { ...alone, lead: 40 }).isShort).toBe(false);
  });

  it("says whether it fits on one line", () => {
    expect(fitName("Lunch", phone).isShort).toBe(true);
    expect(fitName("Lunch by the lake", phone).isShort).toBe(false);
  });

  it("ends a first word that never fits in dots, no smaller than can be read", () => {
    expect(
      fitName("Kunsthistorisches Museum", { ...phone, width: 40 }),
    ).toMatchObject({ withMark: false, size: 10.5, isCut: true });
  });
});
