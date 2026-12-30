import { describe, expect, it } from "vitest";
import { isTelling } from "@/features/telling/by-rules";
import { changeToSay } from "./say-change";

const [FRI, SAT, SUN] = ["2027-02-05", "2027-02-06", "2027-02-07"];
const days = [FRI, SAT, SUN];
const plan = (day: string, title: string) => ({ day, title });

describe("the example of a change", () => {
  it.each([
    [[plan(FRI, "Dinner at The Barn")], "Move dinner to 8"],
    [
      [plan(FRI, "Dinner at The Barn"), plan(SAT, "Fondue dinner")],
      "Move Friday’s dinner to 8",
    ],
    [
      [
        plan(FRI, "Dinner, first try"),
        plan(FRI, "Dinner, second try"),
        plan(SAT, "Dinner"),
      ],
      "Move Saturday’s dinner to 8",
    ],
    [
      [plan(FRI, "Getting ready for dinner"), plan(SAT, "Lunch at the pub")],
      "Move lunch to 1",
    ],
    [[plan(SAT, "Skiing")], null],
    [[], null],
  ])("names a meal of theirs: %#", (plans, says) => {
    expect(changeToSay(plans, days)).toBe(says);
  });

  it("names no weekday on a trip that has it twice", () => {
    const long = Array.from({ length: 9 }, (_, at) => `2027-02-0${at + 1}`);
    const dinners = [plan(FRI, "Dinner"), plan(SAT, "Dinner")];
    expect(changeToSay(dinners, long)).toBeNull();
  });

  it.each([
    "Move dinner to 8",
    "Move Friday’s dinner to 8",
    "Move lunch to 1",
    "Move breakfast to 9",
  ])("is understood when it is typed as it stands: %s", (says) => {
    const around = { days, near: FRI, today: null };
    expect(isTelling(says, "plan", around)).toBe(true);
  });
});
