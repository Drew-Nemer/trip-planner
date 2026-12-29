import { describe, expect, it } from "vitest";
import { eased, GLIDE_MS, heldBack, poseAt, restAt, startAfter } from "./glide";

describe("poseAt", () => {
  it("has her whole in the middle and 0.68 of her size next to it", () => {
    expect(poseAt(0)).toMatchObject({ scale: 1, opacity: 1 });
    expect(poseAt(0).up).toBe(0);
    expect(poseAt(1).scale).toBeCloseTo(0.68);
    expect(poseAt(-1)).toMatchObject({ across: -1, up: 0.115 });
  });

  it("makes her smaller as the next one grows", () => {
    expect(poseAt(0.4).scale).toBeGreaterThan(poseAt(-0.6).scale);
    expect(poseAt(0.5).scale).toBeCloseTo(poseAt(-0.5).scale);
  });

  it("draws the third away not at all", () => {
    expect(poseAt(2).opacity).toBe(1);
    expect(poseAt(3).opacity).toBe(0);
    expect(poseAt(-4).opacity).toBe(0);
  });
});

describe("restAt", () => {
  it("goes on past a third of the way, and back before it", () => {
    expect(restAt(2, 2.4, 0, 5)).toBe(3);
    expect(restAt(2, 2.2, 0, 5)).toBe(2);
    expect(restAt(2, 1.6, 0, 5)).toBe(1);
  });

  it("goes on with speed, but not when flicked back", () => {
    expect(restAt(2, 2.1, 2, 5)).toBe(3);
    expect(restAt(2, 2.15, 0.35, 5)).toBe(3);
    expect(restAt(2, 2.2, -2, 5)).toBe(2);
  });

  it("stops at both ends", () => {
    expect(restAt(5, 5.4, 2, 5)).toBe(5);
    expect(restAt(0, -0.5, -2, 5)).toBe(0);
  });
});

describe("heldBack", () => {
  it("moves with the finger, and slower past the ends", () => {
    expect(heldBack(1.4, 3)).toBe(1.4);
    expect(heldBack(-0.5, 3)).toBeCloseTo(-0.167);
    expect(heldBack(3.6, 3)).toBeCloseTo(3.2);
  });
});

describe("eased", () => {
  it("goes from where it is to where it rests, whatever its first speed", () => {
    for (const start of [1, 2, 3]) {
      expect(eased(0, start)).toBe(0);
      expect(eased(1, start)).toBe(1);
      expect(eased(0.01, start) / 0.01).toBeCloseTo(start, 1);
    }
  });
});

describe("startAfter", () => {
  it("keeps the speed of the finger, within bounds", () => {
    const twice = 2 / GLIDE_MS;
    expect(startAfter(twice, 1)).toBeCloseTo(2);
    expect(startAfter(-twice, -1)).toBeCloseTo(2);
    expect(startAfter(10 * twice, 1)).toBe(3);
    expect(startAfter(0, 1)).toBe(1);
    expect(startAfter(-twice, 1)).toBe(1);
  });
});
