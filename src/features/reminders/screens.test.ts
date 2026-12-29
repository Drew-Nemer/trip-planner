import { describe, expect, it } from "vitest";
import { countdown, type Phone, screenFor, type Test } from "./screens";

const DUE = 100_000;
const test: Test = {
  id: "t",
  due: DUE,
  arrivedAt: null,
  inView: false,
  tapped: false,
  saw: null,
  words: null,
};
const phone: Phone = {
  isIphone: true,
  onHomeScreen: true,
  canNotify: true,
  permission: "granted",
  on: true,
  kinds: ["leave", "evening"],
  connected: true,
  test,
};
const show = (
  changes: Partial<Phone>,
  tested: Partial<Test> | null = {},
  now = DUE + 60_000,
) =>
  screenFor(
    { ...phone, test: tested && { ...test, ...tested }, ...changes },
    now,
  );

describe("screenFor", () => {
  it("starts with what stands in the way", () => {
    expect(show({ isIphone: false })).toBe("computer");
    expect(show({ onHomeScreen: false, canNotify: false })).toBe("install");
    expect(show({ canNotify: false })).toBe("old-phone");
    expect(show({ permission: "denied" })).toBe("blocked");
    expect(show({ on: false, permission: "default" })).toBe("off");
  });

  it("never says on when the phone let go", () => {
    expect(show({ connected: false }, { tapped: true, words: "shown" })).toBe(
      "dropped",
    );
    expect(
      show({ permission: "default" }, { tapped: true, words: "shown" }),
    ).toBe("dropped");
  });

  it("follows the test to its end", () => {
    expect(show({}, {}, DUE - 5000)).toBe("wait");
    expect(show({}, {}, DUE + 5000)).toBe("wait");
    expect(show({}, {})).toBe("ask");
    expect(show({}, { tapped: true })).toBe("words");
    expect(show({}, { saw: true })).toBe("words");
    expect(show({}, { tapped: true, words: "hidden" })).toBe("covered");
    expect(show({}, { tapped: true, words: "fine" })).toBe("works");
    expect(show({}, { tapped: true, words: "shown" })).toBe("works");
  });

  it("tells a hidden test from one that never came", () => {
    expect(show({}, { arrivedAt: DUE, inView: true })).toBe("open");
    expect(show({}, { arrivedAt: DUE, saw: false })).toBe("hidden");
    expect(show({}, { saw: false })).toBe("missing");
  });
});

it("counts down in minutes and seconds", () => {
  expect(countdown(20_000)).toBe("0:20");
  expect(countdown(61_200)).toBe("1:02");
  expect(countdown(-5)).toBe("0:00");
});
