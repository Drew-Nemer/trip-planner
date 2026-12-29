import { describe, expect, it } from "vitest";
import { columnAt } from "./use-slide";

describe("sliding along the bottom menu", () => {
  const row = { left: 45, width: 300 };

  it("counts from the middle of the first column", () => {
    expect(columnAt(95, row, 3)).toBeCloseTo(0);
    expect(columnAt(195, row, 3)).toBeCloseTo(1);
    expect(columnAt(295, row, 3)).toBeCloseTo(2);
    expect(columnAt(245, row, 3)).toBeCloseTo(1.5);
  });

  it("stays on the row when the finger leaves it", () => {
    expect(columnAt(0, row, 3)).toBe(0);
    expect(columnAt(900, row, 3)).toBe(2);
  });
});
