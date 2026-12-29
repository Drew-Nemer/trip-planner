import { describe, expect, it } from "vitest";
import { countLeftOut } from "./left-out";

const trip = { start_date: "2027-06-12", end_date: "2027-06-19" };
const plans = ["2027-06-12", "2027-06-15", "2027-06-19", "2027-06-25", null];
const count = (start_date: string, end_date: string) =>
  countLeftOut(
    plans.map((day) => ({ day })),
    trip,
    { start_date, end_date },
  );

describe("countLeftOut", () => {
  it("counts plans at either end that the new days cut off", () => {
    expect(count("2027-06-12", "2027-06-14")).toBe(2);
    expect(count("2027-06-13", "2027-06-19")).toBe(1);
  });

  it("leaves out ideas without a day and plans that were outside before", () => {
    expect(count("2027-06-12", "2027-06-19")).toBe(0);
    expect(count("2027-06-10", "2027-06-22")).toBe(0);
  });
});
