import { afterEach, beforeEach, expect, test, vi } from "vitest";

const leaveLook = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("./actions", () => ({ leaveLook }));

import { goesUnlessDressed } from "./leave-look";

const DAYS = { pathname: "/s/a-key/t/a-trip", search: "" };
const at = (location: { pathname: string; search: string }) =>
  vi.stubGlobal("window", { location });

beforeEach(() => {
  vi.useFakeTimers();
  leaveLook.mockClear();
  at(DAYS);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("a look waits for its stage on a slow line", () => {
  goesUnlessDressed("a-key", "slow");
  vi.advanceTimersByTime(10_000);
  at({ pathname: "/s/a-key/t/a-trip/outfits", search: "?look=slow" });
  vi.advanceTimersByTime(10_000);
  expect(leaveLook).not.toHaveBeenCalled();
});

test("a look goes when she went somewhere else instead", () => {
  goesUnlessDressed("a-key", "left");
  vi.advanceTimersByTime(500);
  at({ pathname: "/s/a-key/t/a-trip/packing", search: "" });
  vi.advanceTimersByTime(1000);
  expect(leaveLook).toHaveBeenCalledWith("a-key", "left");
});

test("a look goes when its stage never came", () => {
  goesUnlessDressed("a-key", "never");
  vi.advanceTimersByTime(62_000);
  expect(leaveLook).toHaveBeenCalledTimes(1);
});
