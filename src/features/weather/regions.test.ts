import { expect, test } from "vitest";
import { isWithin } from "./regions";

const montreal = { admin1: "Quebec", country: "Canada", country_code: "CA" };
const stowe = {
  admin1: "Vermont",
  country: "United States",
  country_code: "US",
};
const london = {
  admin1: "England",
  country: "United Kingdom",
  country_code: "GB",
};

test.each([
  [stowe, "vt"],
  [stowe, "Vermont"],
  [stowe, "usa"],
  [montreal, "qc"],
  [montreal, "Québec"],
  [montreal, "canada"],
  [london, "uk"],
  [london, "england"],
])("%o is in %s", (place, within) => {
  expect(isWithin(place, within)).toBe(true);
});

test("a town of the same name elsewhere is not the one that is meant", () => {
  expect(isWithin({ ...montreal, admin1: "Ontario" }, "uk")).toBe(false);
  expect(isWithin(stowe, "qc")).toBe(false);
  expect(isWithin({}, "qc")).toBe(false);
});
