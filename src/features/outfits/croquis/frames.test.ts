import { describe, expect, it } from "vitest";
import { FRAMES, type Frame, frameOut } from "./frames";

const heights = Array.from({ length: 53 }, (_, i) => i * 10);

describe.each(
  Object.entries(FRAMES) as [string, Frame][],
)("the %s frame", (_name, frame) => {
  it("keeps the order of things from the middle out, so no line crosses", () => {
    for (const y of heights) {
      for (let x = 1; x <= 90; x++) {
        expect(frameOut(frame, x, y), `${x} at ${y}`).toBeGreaterThanOrEqual(
          frameOut(frame, x - 1, y),
        );
      }
    }
  });

  it("treats left and right alike, and leaves the middle where it is", () => {
    for (const y of heights) {
      expect(frameOut(frame, 0, y)).toBeCloseTo(0);
      expect(frameOut(frame, -30, y)).toBe(-frameOut(frame, 30, y));
    }
  });

  it("leaves the head alone", () => {
    expect(frameOut(frame, 17, 36)).toBe(17);
  });

  it("has no sudden step from one height to the next", () => {
    for (let y = 1; y < 520; y++) {
      for (const x of [5, 20, 45, 60]) {
        const step = frameOut(frame, x, y) - frameOut(frame, x, y - 1);
        expect(Math.abs(step), `${x} at ${y}`).toBeLessThan(5);
      }
    }
  });
});
