import { describe, expect, it } from "vitest";
import { secondTaps } from "./second-tap";

describe("secondTaps", () => {
  const start = () => {
    let time = 1000;
    return { taps: secondTaps(() => time), wait: (ms: number) => (time += ms) };
  };
  const HERE = { x: 100, y: 500 };

  it("leaves out a tap in the same place right after a change", () => {
    const { taps, wait } = start();
    expect(taps.isAgain(HERE)).toBe(false);
    taps.changed(HERE);
    wait(300);
    expect(taps.isAgain({ x: 112, y: 490 })).toBe(true);
    wait(150);
    expect(taps.isAgain(HERE)).toBe(false);
  });

  it("counts a quick tap on another thing", () => {
    const { taps, wait } = start();
    taps.changed(HERE);
    wait(200);
    expect(taps.isAgain({ x: 180, y: 500 })).toBe(false);
  });

  it("waits for a slow phone to show the change first", () => {
    const { taps, wait } = start();
    const change = taps.changed(HERE);
    wait(600);
    change.seen();
    wait(300);
    expect(taps.isAgain(HERE)).toBe(true);
  });
});
