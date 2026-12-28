import { describe, expect, it } from "vitest";
import { fitOf, letters, shelvesAcross } from "./fit";
import type { Stand } from "./shelves";

describe("how many shelves go side by side", () => {
  it("fills a wide screen without a shelf left over", () => {
    expect(shelvesAcross(4, 3, 1900)).toBe(2);
    expect(shelvesAcross(6, 3, 1900)).toBe(3);
  });

  it("never has more places than shelves", () => {
    expect(shelvesAcross(1, 2, 1900)).toBe(1);
    expect(shelvesAcross(2, 1, 1900)).toBe(2);
  });

  it("keeps room for the looks on a narrower screen", () => {
    expect(shelvesAcross(10, 4, 760)).toBe(1);
    expect(shelvesAcross(10, 1, 1900)).toBeGreaterThan(3);
  });
});

describe("a name on two lines", () => {
  it("is broken where the lines come out most alike", () => {
    expect(letters("Ski day")).toBe(7);
    expect(letters("The nice dinner")).toBe(8);
    expect(letters("Broadway show at the Majestic")).toBe(15);
    expect(letters("Rijsttafelrestaurant")).toBe(20);
  });
});

describe("what the shelves have to hold", () => {
  const shelf = (...names: string[]) => ({
    stands: names.map((name) => ({ name }) as Stand),
  });

  it("goes by the fullest shelf and the longest name", () => {
    expect(fitOf([shelf("Ski"), shelf("Brunch", "Drive")])).toEqual({
      looks: 2,
      isLong: false,
    });
    expect(fitOf([shelf("Coffee and bagels")]).isLong).toBe(true);
  });

  it("still has room for one on empty shelves", () => {
    expect(fitOf([]).looks).toBe(1);
    expect(fitOf([shelf(..."abcdefgh")]).looks).toBe(6);
  });
});
