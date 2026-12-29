import { expect, test } from "vitest";
import { isBehind, stampedPart } from "./stamp";

test("the moment a file was made is no change", () => {
  const plans = [{ id: "1", title: "Sleigh ride" }];
  const file = (exported_at: string, tables: unknown = { plans }) =>
    stampedPart({ version: 1, tables, exported_at });
  expect(file("10:00")).toBe(file("10:01"));
  expect(file("10:00", { plans: [] })).not.toBe(file("10:00"));
});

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
