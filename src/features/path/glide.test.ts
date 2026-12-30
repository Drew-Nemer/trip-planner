import { describe, expect, it } from "vitest";
import { glide } from "./glide";

/** A box as browsers have it: it keeps whole pixels, and never past its end. */
const boxOf = (start: number, whole: (top: number) => number, end = 5000) => {
  let kept = start;
  return {
    get scrollTop() {
      return kept;
    },
    set scrollTop(top) {
      kept = whole(Math.min(end, Math.max(0, top)));
    },
  };
};

/** Glides until nothing more is asked for, or far too long. */
const framesOf = (box: { scrollTop: number }, top: number) => {
  const asked: (() => void)[] = [];
  let frames = 0;
  glide(box, top, (step) => asked.push(step));
  for (let step = asked.shift(); step && frames < 500; step = asked.shift()) {
    frames += 1;
    step();
  }
  return frames;
};

describe("glide", () => {
  it.each([
    ["cuts off", Math.trunc],
    ["rounds", Math.round],
    ["keeps parts", (top: number) => top],
  ])("arrives and rests in a browser that %s", (_, whole) => {
    for (const [from, to] of [
      [3148, 2431.6],
      [2431, 2979.3],
      [2976, 2979.3],
      [2435, 2431.6],
      [12, 12.4],
    ]) {
      const box = boxOf(from, whole);
      expect(framesOf(box, to)).toBeLessThan(60);
      expect(box.scrollTop).toBe(whole(to));
    }
  });

  it("rests at the end when the goal lies past it", () => {
    const box = boxOf(100, Math.round, 700);
    expect(framesOf(box, 900)).toBeLessThan(60);
    expect(box.scrollTop).toBe(700);
  });

  it("goes a part of the way with each frame", () => {
    const box = boxOf(1000, Math.round);
    glide(box, 0, () => {});
    expect(box.scrollTop).toBe(840);
  });
});
