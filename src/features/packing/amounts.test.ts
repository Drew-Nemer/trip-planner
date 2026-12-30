import { describe, expect, it } from "vitest";
import {
  amountFor,
  amountRuleFor,
  DAILY_WITH_SPARES,
  suggestedAmount,
} from "./amounts";

describe("amountFor", () => {
  it("keeps a fixed number whatever the trip length", () => {
    expect(amountFor({ fixed: 2 }, { days: 1 })).toBe(2);
    expect(amountFor({ fixed: 2 }, { days: 14 })).toBe(2);
  });

  it("counts so many a day, with spares, up to a cap", () => {
    expect(amountFor({ perDay: 1 }, { days: 3 })).toBe(3);
    expect(amountFor({ perDay: 1, spare: 1 }, { days: 3 })).toBe(4);
    expect(amountFor({ perDay: 1, spare: 1, max: 10 }, { days: 30 })).toBe(10);
    expect(amountFor({ perDay: 5 }, { days: 3 })).toBe(15);
  });

  it("rounds up, so the list never leaves you short", () => {
    expect(amountFor({ perDay: 0.5 }, { days: 3 })).toBe(2);
    expect(amountFor({ everyDays: 3 }, { days: 4 })).toBe(2);
    expect(amountFor({ everyDays: 2, max: 4 }, { days: 14 })).toBe(4);
  });

  it("is not thrown by float noise", () => {
    expect(amountFor({ perDay: 0.1 }, { days: 30 })).toBe(3);
  });

  it("packs for the days between washes when there is laundry", () => {
    expect(amountFor({ perDay: 1 }, { days: 10, washEvery: 4 })).toBe(4);
    expect(amountFor({ everyDays: 3 }, { days: 10, washEvery: 4 })).toBe(2);
    expect(amountFor({ fixed: 2 }, { days: 10, washEvery: 4 })).toBe(2);
    expect(amountFor({ perDay: 1 }, { days: 2, washEvery: 4 })).toBe(2);
  });

  it("always answers a whole number from 1 to 99", () => {
    expect(amountFor({ fixed: 0 }, { days: 3 })).toBe(1);
    expect(amountFor({ perDay: 1 }, { days: 0 })).toBe(1);
    expect(amountFor({ perDay: 50 }, { days: 9 })).toBe(99);
    expect(amountFor({ perDay: 1 }, { days: 2.9 })).toBe(2);
  });

  it("gives a daily thing two spares", () => {
    expect(amountFor(DAILY_WITH_SPARES, { days: 3 })).toBe(5);
  });
});

describe("suggestedAmount", () => {
  const weekend = { days: 3 };

  it("counts the things people bring one a day of", () => {
    expect(suggestedAmount("Underwear", weekend)).toBe(4);
    expect(suggestedAmount("Socks", weekend)).toBe(4);
    expect(suggestedAmount("T-shirts", weekend)).toBe(3);
    expect(suggestedAmount("silk blouse", weekend)).toBe(3);
  });

  it("counts the things worn more than once", () => {
    expect(suggestedAmount("Jeans", weekend)).toBe(2);
    expect(suggestedAmount("Bras", weekend)).toBe(1);
    expect(suggestedAmount("Pajamas", weekend)).toBe(1);
    expect(suggestedAmount("Sweater", weekend)).toBe(1);
    expect(suggestedAmount("Thermal base layers", weekend)).toBe(2);
    expect(suggestedAmount("Tights", { days: 7 })).toBe(4);
  });

  it("lets the more specific name win", () => {
    expect(suggestedAmount("Wool socks", { days: 9 })).toBe(5);
    expect(suggestedAmount("Sports bra", { days: 4 })).toBe(2);
  });

  it("says nothing about things people bring one of", () => {
    for (const name of [
      "Phone charger",
      "Winter coat",
      "Laptop",
      "Passport",
      "Snow pants",
      "Ski pants",
      "Jumper cables",
      "Diaper bag",
      "Sock liners",
      "Briefcase",
      "Pantyhose bag",
    ]) {
      expect(suggestedAmount(name, weekend), name).toBeNull();
    }
  });

  it("reads plurals and capitals the same way", () => {
    expect(amountRuleFor("SOCK")).toEqual(amountRuleFor("socks"));
    expect(amountRuleFor("Tee")).toEqual(amountRuleFor("tees"));
  });
});
