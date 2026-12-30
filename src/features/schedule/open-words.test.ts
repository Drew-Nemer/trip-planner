import { describe, expect, it } from "vitest";
import type { CalendarDay, CalendarPlan } from "./calendar-plan";
import { findOpen, openWords } from "./open-words";

describe("what is open", () => {
  it.each([
    [["look a"], "outfit to choose"],
    [["look a", "look b"], "outfits to choose"],
    [["stay 2027-01-02"], "night to book"],
    [["stay 2027-01-02", "stay 2027-01-03"], "nights to book"],
    [["look a", "stay 2027-01-02"], "to choose"],
  ])("%j is said as %s", (open, words) => {
    expect(openWords(open)).toBe(words);
  });
});

describe("what is counted as open", () => {
  const bare = (key: string, ...worn: string[]) =>
    ({ key, worn, isBare: true }) as CalendarPlan;
  const day = (plans: CalendarPlan[], isStayMissing = false) =>
    ({ day: "2027-01-02", plans, isStayMissing }) as CalendarDay;

  it("counts a started look once, however many plans it is for", () => {
    const plans = [
      bare("breakfast", "ski"),
      bare("ski", "ski"),
      bare("dinner"),
    ];
    expect(findOpen([day(plans)], () => true)).toEqual([
      "look breakfast",
      "look dinner",
    ]);
  });

  it("counts nights always, and looks only when it is time", () => {
    const days = [day([bare("dinner")], true)];
    expect(findOpen(days, () => false)).toEqual(["stay 2027-01-02"]);
  });
});
