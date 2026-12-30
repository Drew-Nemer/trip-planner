import { describe, expect, it } from "vitest";
import { fitOf, letters, shelvesAcross } from "./fit";
import type { Stand } from "./shelves";

const looks = (count: number, told = false) =>
  fitOf(
    [
      {
        stands: Array.from({ length: count }, () => ({ name: "Ski" }) as Stand),
      },
    ],
    { told },
  );

describe("how many shelves go side by side", () => {
  it("fills a wide screen without a shelf left over", () => {
    expect(shelvesAcross(4, looks(3), 1900)).toBe(2);
    expect(shelvesAcross(6, looks(3), 1900)).toBe(3);
  });

  it("never has more places than shelves", () => {
    expect(shelvesAcross(1, looks(2), 1900)).toBe(1);
    expect(shelvesAcross(2, looks(1), 1900)).toBe(2);
  });

  it("keeps room for the looks on a narrower screen", () => {
    expect(shelvesAcross(10, looks(4), 760)).toBe(1);
    expect(shelvesAcross(10, looks(1), 1900)).toBeGreaterThan(3);
    expect(shelvesAcross(3, looks(1, true), 1400)).toBe(3);
    expect(shelvesAcross(3, looks(2, true), 1400)).toBe(2);
  });
});

describe("a name on two lines", () => {
  it("is broken where the lines come out most alike", () => {
    expect(letters("Ski day")).toBe(7);
    expect(letters("The nice dinner")).toBe(8);
    expect(letters("Broadway show at the Majestic")).toBe(15);
    expect(letters("Rijsttafelrestaurant")).toBe(20);
  });

  it("gives a word with wide letters the room it takes", () => {
    expect(letters("Snowmobiling at Stratton")).toBeGreaterThan(12);
    expect(letters("Commonwealth Avenue walk")).toBeGreaterThan(14);
  });
});

describe("what the shelves have to hold", () => {
  const shelf = (...names: string[]) => ({
    stands: names.map((name) => ({ name }) as Stand),
  });

  it("goes by the fullest shelf and the longest name", () => {
    expect(fitOf([shelf("Ski"), shelf("Brunch", "Drive")])).toMatchObject({
      looks: 2,
      isLong: false,
    });
    expect(fitOf([shelf("Coffee and bagels")]).isLong).toBe(true);
  });

  it("gives choices the room they take", () => {
    const choices = { name: "Ski", outfit: { looks: [[], []] } };
    const wide = (stand: object, told: boolean) =>
      fitOf([{ stands: [stand as Stand] }], { told }).wide;
    expect(wide(choices, false)).toBeGreaterThan(wide({ name: "Ski" }, false));
    expect(wide(choices, true)).toBeCloseTo(0.725);
  });

  it("still has room for one on empty shelves", () => {
    expect(fitOf([]).looks).toBe(1);
    expect(fitOf([shelf(..."abcdefgh")]).looks).toBe(6);
  });
});
