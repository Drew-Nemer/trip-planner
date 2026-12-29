import { describe, expect, it } from "vitest";
import { columnAt } from "./use-slide";

describe("sliding along the bottom menu", () => {
  const row = { left: 45, right: 345, width: 300, top: 770, bottom: 816 };
  const at = (x: number, y = 790) => columnAt({ x, y }, row, 3);

  it("counts from the middle of the first column", () => {
    expect(at(95)).toBeCloseTo(0);
    expect(at(195)).toBeCloseTo(1);
    expect(at(295)).toBeCloseTo(2);
    expect(at(245)).toBeCloseTo(1.5);
  });

  it("stays on the row for a finger just beside it", () => {
    expect(at(20)).toBe(0);
    expect(at(370)).toBe(2);
    expect(at(195, 740)).toBeCloseTo(1);
  });

  it("picks nothing further away", () => {
    expect(at(195, 600)).toBeNull();
    expect(at(0)).toBeNull();
  });
});
