import { expect, test } from "vitest";
import { isDay } from "./dates";

test("only days on the calendar count as days", () => {
  expect(isDay("2028-02-29")).toBe(true);
  expect(isDay("2027-02-29")).toBe(false);
  expect(isDay("9999-99-99")).toBe(false);
  expect(isDay("2027-1-1")).toBe(false);
  expect(isDay("tomorrow")).toBe(false);
});
