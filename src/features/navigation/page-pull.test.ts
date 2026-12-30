import { describe, expect, it } from "vitest";
import { pullDone, pullGoes, pullStart } from "./page-pull";

describe("what the first movement of a finger means", () => {
  it("waits while it could still be a tap", () => {
    expect(pullStart(6, 4, false)).toBe("wait");
  });

  it("is a pull when it is clearly sideways, either way", () => {
    expect(pullStart(-14, 3, false)).toBe("pull");
    expect(pullStart(14, -3, false)).toBe("pull");
  });

  it("is none when it goes up or down, or slantwise", () => {
    expect(pullStart(2, 20, false)).toBe("no");
    expect(pullStart(-14, 12, false)).toBe("no");
  });

  it("is none once the finger has picked something up", () => {
    expect(pullStart(-30, 1, true)).toBe("no");
  });
});

describe("whether letting go opens the page beside this one", () => {
  it("does after a third of the screen, however slowly", () => {
    expect(pullDone(-130, 0, 390, "left")).toBe(true);
    expect(pullDone(130, 0, 390, "right")).toBe(true);
    expect(pullDone(-100, 0, 390, "left")).toBe(false);
  });

  it("does after a flick, but not after a twitch", () => {
    expect(pullDone(-70, -0.8, 390, "left")).toBe(true);
    expect(pullDone(-40, -1.5, 390, "left")).toBe(false);
  });

  it("does not when the finger was on its way back", () => {
    expect(pullDone(-200, 0.5, 390, "left")).toBe(false);
  });

  it("does not towards the side with nothing there", () => {
    expect(pullDone(300, 2, 390, "left")).toBe(false);
  });
});

describe("how far the page goes along", () => {
  it("follows the finger towards the page beside it", () => {
    expect(pullGoes(-150, 390, "left")).toBe(-150);
    expect(pullGoes(500, 390, "right")).toBe(390);
  });

  it("gives way only a little the other way", () => {
    expect(pullGoes(40, 390, "left")).toBeGreaterThan(5);
    expect(pullGoes(350, 390, "left")).toBeLessThan(44);
    expect(pullGoes(-350, 390, "right")).toBeGreaterThan(-44);
  });
});
