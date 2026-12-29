import { expect, test } from "vitest";
import { isBehind } from "./stamp";

test("a page is read again when something changed, or after a while", () => {
  const screen = { stamp: "a", at: 0 };
  expect(isBehind(screen, "a", 30_000)).toBe(false);
  expect(isBehind(screen, "b", 1000)).toBe(true);
  expect(isBehind(screen, "a", 5 * 60_000)).toBe(true);
});

test("without a stamp to go by it is read again every minute", () => {
  expect(isBehind({ stamp: "a", at: 0 }, null, 30_000)).toBe(false);
  expect(isBehind({ stamp: "a", at: 0 }, null, 60_000)).toBe(true);
  expect(isBehind({ stamp: null, at: 0 }, "a", 60_000)).toBe(true);
});
