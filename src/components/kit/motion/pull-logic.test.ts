import { describe, expect, it } from "vitest";
import { isSlip, pullDone, pullStart } from "./pull-logic";

describe("what a finger on a panel is doing", () => {
  it("waits while the finger only trembles, as in a tap", () => {
    expect(pullStart(0, 0, false)).toBe("wait");
    expect(pullStart(3, 4, false)).toBe("wait");
  });

  it("pulls when it goes down", () => {
    expect(pullStart(0, 8, false)).toBe("pull");
    expect(pullStart(-9, 14, false)).toBe("pull");
  });

  it("leaves going up and going sideways to the panel", () => {
    expect(pullStart(0, -8, false)).toBe("no");
    expect(pullStart(14, 9, false)).toBe("no");
  });

  it("wants it clearer on a row that goes sideways", () => {
    expect(pullStart(9, 14, true)).toBe("no");
    expect(pullStart(4, 14, true)).toBe("pull");
  });
});

describe("letting go of a panel", () => {
  const slow = (dy: number, most = dy) => ({ dy, most, speed: 0 });

  it("closes it after a third of the way, however slowly", () => {
    expect(pullDone(slow(100), 400)).toBe(false);
    expect(pullDone(slow(130), 400)).toBe(true);
  });

  it("never asks for a very long way, nor closes by a hair", () => {
    expect(pullDone(slow(180), 800)).toBe(true);
    expect(pullDone(slow(50), 120)).toBe(false);
    expect(pullDone(slow(64), 120)).toBe(true);
  });

  it("closes it with a flick", () => {
    expect(pullDone({ dy: 50, most: 50, speed: 0.9 }, 600)).toBe(true);
    expect(pullDone({ dy: 20, most: 20, speed: 2 }, 600)).toBe(false);
  });

  it("lets someone think better of it", () => {
    expect(pullDone({ dy: 200, most: 210, speed: -0.5 }, 600)).toBe(false);
    expect(pullDone(slow(200, 260), 600)).toBe(false);
  });
});

describe("a tap that slips", () => {
  it("is still a tap when it slips a little", () => {
    expect(isSlip({ dx: 0, most: 8, ms: 90 })).toBe(true);
    expect(isSlip({ dx: 3, most: 11, ms: 250 })).toBe(true);
  });

  it("is none when it goes on, down or to the side", () => {
    expect(isSlip({ dx: 0, most: 13, ms: 90 })).toBe(false);
    expect(isSlip({ dx: 40, most: 8, ms: 90 })).toBe(false);
  });

  it("is none when the finger stays", () => {
    expect(isSlip({ dx: 0, most: 8, ms: 900 })).toBe(false);
  });
});
