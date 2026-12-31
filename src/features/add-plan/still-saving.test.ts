import { expect, it } from "vitest";
import { stillSaving } from "./still-saving";

it("names what is on its way, and counts the rest", () => {
  expect(stillSaving([])).toBeNull();
  expect(stillSaving(["“Lunch”"])).toBe("Still saving “Lunch”");
  expect(stillSaving(["“Lunch”", "“Dinner”"])).toBe(
    "Still saving “Lunch” and 1 more",
  );
});
