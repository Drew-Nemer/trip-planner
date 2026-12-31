import { expect, test } from "vitest";
import { isBehind, readAt, restAfter } from "./stamp";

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

test("a copy from a while ago is read again even if nobody changed a thing", () => {
  const now = Date.UTC(2027, 0, 2, 12);
  const made = (minutes: number) => new Date(now - minutes * 60_000);
  const isDue = (copy: Date | null) =>
    isBehind({ stamp: "a", at: readAt(copy, now) }, "a", now);
  expect(isDue(null)).toBe(false);
  expect(isDue(made(20))).toBe(false);
  expect(isDue(made(180))).toBe(true);
});

test("an app that gives no answer is left alone longer each time", () => {
  expect([1, 2, 3, 4, 50].map(restAfter)).toEqual([
    10_000, 20_000, 40_000, 60_000, 60_000,
  ]);
});
