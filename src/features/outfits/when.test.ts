import { describe, expect, it } from "vitest";
import { wornLine } from "./when";

describe("the line under a look's name", () => {
  const look = {
    name: "Dinner at the inn",
    day: null,
    time_of_day: null,
    choice_count: 1,
  };
  const plan = {
    title: "Dinner at the inn",
    day: "2027-01-01",
    start_time: "19:00",
    location: null,
  };

  it("doesn't say the plan's name twice", () => {
    expect(wornLine(look, [plan])).toBe("Fri 7 PM");
    expect(wornLine({ ...look, name: "Red dress" }, [plan])).toBe(
      "Fri 7 PM, Dinner at the inn",
    );
  });

  it("says where the plan is, or how many choices there are", () => {
    const at = { ...plan, location: "Harrison’s, 25 Main St" };
    expect(wornLine(look, [at])).toBe("Fri 7 PM, Harrison’s");
    expect(wornLine({ ...look, choice_count: 3 }, [at])).toBe(
      "Fri 7 PM, 3 choices",
    );
  });
});
