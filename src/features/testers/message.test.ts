import { describe, expect, test, vi } from "vitest";
import { stepsMessage } from "./message";
import { AT_ONCE, type Step } from "./steps";

vi.mock("server-only", () => ({}));

const STEP: Step = {
  visit: "0b0e5c0e-5c43-4b52-9d0c-6a1d8e1b7a11",
  n: 1,
  day: "2027-01-02",
  at: 0,
  wide: false,
  did: "tap",
  screen: "path",
  what: "add a plan",
};

describe("what a tester's phone may send", () => {
  test("steps in the app's own words", () => {
    expect(stepsMessage.parse({ steps: [STEP] })).toEqual({ steps: [STEP] });
  });

  test("anything else is not kept as it was sent", () => {
    const steps = [
      { ...STEP, screen: "Vermont", what: "Dinner with Nora", panel: "Theo" },
    ];
    expect(stepsMessage.parse({ steps }).steps[0]).toMatchObject({
      screen: "another page",
      what: "another button",
      panel: "another panel",
    });
  });

  test("a field nobody asked for is dropped", () => {
    const steps = [{ ...STEP, typed: "Dinner with Nora" }];
    expect(stepsMessage.parse({ steps })).toEqual({ steps: [STEP] });
  });

  test("no more than fit at once", () => {
    const steps = Array.from({ length: AT_ONCE + 1 }, () => STEP);
    expect(stepsMessage.safeParse({ steps }).success).toBe(false);
  });
});
