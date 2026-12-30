import { describe, expect, test } from "vitest";
import { hangUp, type Lying, layOut, steady } from "./lay";

const PHONE = { width: 298, height: 176, scale: 1 };
const coat = (id: string): Lying => ({ id, w: 58, h: 125 });
const hat = (id: string): Lying => ({ id, w: 52, h: 42 });
const many = (count: number, make: (id: string) => Lying) =>
  Array.from({ length: count }, (_, at) => make(`thing-${at}`));

describe("layOut", () => {
  test("an empty bag has nothing in it", () => {
    expect(layOut([], PHONE)).toEqual({ spots: [], hidden: [] });
  });

  test("a few things lie in one row, larger, in the middle", () => {
    const { spots } = layOut([coat("a"), hat("b")], PHONE);
    expect(spots.map(({ w, row }) => [w, row])).toEqual([
      [58 * 1.3, 0],
      [52 * 1.3, 0],
    ]);
    const left = spots[0].x;
    const right = PHONE.width - (spots[1].x + spots[1].w);
    expect(left).toBeCloseTo(right);
  });

  test("long things lie behind small ones", () => {
    const { spots } = layOut(
      [...many(4, hat), ...["a", "b", "c", "d", "e"].map(coat)],
      PHONE,
    );
    const rowOf = (id: string) => spots.find((spot) => spot.id === id)?.row;
    expect(rowOf("a")).toBe(0);
    expect(rowOf("thing-0")).toBe(1);
  });

  test.each([1, 2, 5, 9, 14, 20, 37, 80])("%i things stay inside", (count) => {
    const things = many(count, (id) => (steady(id) > 0.5 ? coat(id) : hat(id)));
    const { spots, hidden } = layOut(things, PHONE);
    expect(spots.length + hidden.length).toBe(count);
    for (const { x, y, w, h } of spots) {
      expect(x).toBeGreaterThanOrEqual(-0.01);
      expect(y).toBeGreaterThanOrEqual(-0.01);
      expect(x + w).toBeLessThanOrEqual(PHONE.width + 0.01);
      expect(y + h).toBeLessThanOrEqual(PHONE.height + 0.01);
      expect(Math.max(w, h)).toBeGreaterThanOrEqual(43.9 * (42 / 52));
    }
  });

  test.each([1, 3, 8])("%i small things lie clear of the clothes", (count) => {
    const small = (id: string): Lying => ({ id, w: 46, h: 51, isSmall: true });
    const { spots, hidden } = layOut(
      [
        ...many(count, small),
        ...["a", "b", "c", "d", "e", "f"].map((id) => coat(id)),
      ],
      PHONE,
    );
    expect(hidden).toEqual([]);
    const [strip, clothes] = [true, false].map((isSmall) =>
      spots.filter(({ id }) => id.startsWith("thing") === isSmall),
    );
    expect(strip).toHaveLength(count);
    const top = Math.min(...strip.map(({ y }) => y));
    expect(Math.max(...clothes.map(({ y, h }) => y + h))).toBeLessThan(top);
    for (const { x, y, w, h } of strip) {
      expect(h).toBeGreaterThanOrEqual(44);
      expect(x).toBeGreaterThanOrEqual(-0.01);
      expect(x + w).toBeLessThanOrEqual(PHONE.width + 0.01);
      expect(y + h).toBeLessThanOrEqual(PHONE.height + 0.01);
    }
  });

  test("past what fits, the newest stay in sight", () => {
    const { spots, hidden } = layOut(many(200, coat), PHONE);
    expect(hidden[0]).toBe("thing-0");
    expect(spots.some(({ id }) => id === "thing-199")).toBe(true);
    expect(hidden.length).toBeGreaterThan(0);
  });

  test("the same things lie the same way twice", () => {
    const things = many(12, coat);
    expect(layOut(things, PHONE)).toEqual(layOut(things, PHONE));
  });

  test("a wider bag draws them larger", () => {
    const wide = { width: 578, height: 235, scale: 1.55 };
    expect(layOut([hat("a")], wide).spots[0].w).toBeCloseTo(52 * 1.55 * 1.3);
  });
});

describe("hanging clothes", () => {
  const rail = { width: 227, height: 290, scale: 2.4 };
  const clothes = (count: number) =>
    Array.from({ length: count }, (_, at) => ({
      id: `${at}`,
      w: 40 + (at % 3) * 15,
      h: 70 + (at % 4) * 18,
    }));

  test("the longest is at the back and at the left", () => {
    const { spots, hidden } = hangUp(clothes(4), rail);
    expect(hidden).toEqual([]);
    expect(spots.map(({ h }) => h)).toEqual(
      spots.map(({ h }) => h).sort((a, b) => b - a),
    );
    expect(spots.map(({ row }) => row)).toEqual([0, 1, 2, 3]);
  });

  test("every one is on the rail, and a thumb finds a piece of it", () => {
    for (let count = 1; count <= 12; count++) {
      const { spots, hidden } = hangUp(clothes(count), rail);
      expect(spots.length + hidden.length).toBe(count);
      spots.forEach(({ x, w, h }, at) => {
        expect(x).toBeGreaterThanOrEqual(-0.01);
        expect(x + w).toBeLessThanOrEqual(rail.width + 0.01);
        expect(h).toBeLessThanOrEqual(rail.height);
        const next = spots[at + 1];
        if (next) expect(next.x - x).toBeGreaterThanOrEqual(24);
      });
    }
  });

  test("five hang without one being left out", () => {
    expect(hangUp(clothes(5), rail).hidden).toEqual([]);
  });
});
