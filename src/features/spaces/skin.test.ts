import { describe, expect, it } from "vitest";
import { SKIN_TONES } from "@/features/outfits/croquis/croquis";
import { figureOf } from "./avatar";
import { SKIN_PATH, SKIN_STEPS, skinAt, skinName, skinStep } from "./skin";

const brightness = (hex: string) =>
  [1, 3, 5].reduce(
    (sum, i) => sum + Number.parseInt(hex.slice(i, i + 2), 16),
    0,
  );

describe("the skin range", () => {
  it("goes from light to deep, and never back", () => {
    for (let step = 1; step <= SKIN_STEPS; step++) {
      expect(brightness(skinAt(step))).toBeLessThan(
        brightness(skinAt(step - 1)),
      );
    }
  });

  it("passes exactly through each of the six tones people could pick before", () => {
    for (const tone of SKIN_TONES) {
      expect(skinAt(skinStep(tone))).toBe(tone);
      expect(figureOf({ skin: tone }).skin).toBe(tone);
    }
  });

  it("finds the nearest place for a color that is not on it", () => {
    expect(skinStep("#ffffff")).toBe(0);
    expect(skinStep("#000000")).toBe(SKIN_STEPS);
  });

  it("stays on the path when asked for a step past either end", () => {
    expect(skinAt(-5)).toBe(SKIN_PATH[0]);
    expect(skinAt(SKIN_STEPS + 5)).toBe(SKIN_PATH[SKIN_PATH.length - 1]);
  });

  it("has a word for every step", () => {
    for (let step = 0; step <= SKIN_STEPS; step++) {
      expect(skinName(step)).toBeTruthy();
    }
  });
});
