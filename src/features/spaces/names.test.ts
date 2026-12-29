import { describe, expect, it } from "vitest";
import { householdName, NO_NAME, sameName } from "./names";

describe("householdName", () => {
  it("goes by the names of the people in it", () => {
    expect(householdName(["Priya"])).toBe("Priya’s trips");
    expect(householdName(["Priya", "Kim"])).toBe("Priya & Kim’s trips");
  });

  it("needs no name to start with", () => {
    expect(householdName([NO_NAME])).toBe("My trips");
    expect(householdName([])).toBe("My trips");
    expect(householdName([NO_NAME, "Kim"])).toBe("My trips with Kim");
  });

  it("stays within what a household's name can hold", () => {
    expect(householdName(["a".repeat(40), "b".repeat(40)]).length).toBe(80);
  });
});

describe("sameName", () => {
  it("looks past capitals and spaces", () => {
    expect(sameName(" kim ", "Kim")).toBe(true);
    expect(sameName("Kim", "Kimberly")).toBe(false);
  });
});
