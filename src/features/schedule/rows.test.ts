import { describe, expect, it } from "vitest";
import type { CalendarPlan } from "./calendar-plan";
import { planOf } from "./plan-for-tests";
import { freeSpot, namesOf, placeRow, xAt } from "./rows";

const PHONE = { width: 390, isWide: false };
const WIDE = { width: 1280, isWide: true };
const row = (plans: CalendarPlan[], scale = WIDE) =>
  placeRow({ plans, stands: [] }, scale);

describe("placeRow", () => {
  it("stands a plan at its hour", () => {
    const [ski] = row([planOf("ski", [12, 15])]).items;
    expect(ski.at).toBe(Math.round(xAt(12 * 60, WIDE)));
    expect(ski.half).toBeNull();
  });

  it("puts a ride in the middle of its trip on a phone", () => {
    const image = planOf("x", null).picture.image;
    const [train] = row(
      [planOf("train", [10, 14], { picture: { image, isRide: true } })],
      PHONE,
    ).items;
    expect(train.at + 20).toBeCloseTo(xAt(12 * 60, PHONE), -1);
  });

  it("makes two plans at one time two thin bars", () => {
    const { items } = row([
      planOf("kayaks", [14, 17]),
      planOf("shops", [15, 17]),
      planOf("dinner", [19, 21]),
    ]);
    expect(items.map(({ half }) => half)).toEqual([0, 1, null]);
  });

  it("keeps a full day in order and inside the row", () => {
    const plans = Array.from({ length: 9 }, (_, index) =>
      planOf(`plan ${index}`, [9 + index, 10 + index]),
    );
    const { items } = row(plans, PHONE);
    const lefts = items.map(({ left }) => left);
    expect(lefts).toEqual([...lefts].sort((a, b) => a - b));
    expect(items.map(({ key }) => key)).toEqual(plans.map(({ key }) => key));
    expect(Math.min(...lefts)).toBeGreaterThanOrEqual(54);
    expect(Math.max(...lefts)).toBeLessThan(340);
  });

  it("goes by pictures where a full day has no room for every name", () => {
    const plans = Array.from({ length: 7 }, (_, index) =>
      planOf(`a longer name ${index}`, [9 + index, 10 + index], {
        status: index === 3 ? "booked" : "planned",
      }),
    );
    const { items } = row(plans, { width: 768, isWide: true });
    expect(items.find(({ isNamed }) => isNamed)?.key).toBe("a longer name 3");
    for (const [index, item] of items.slice(1).entries()) {
      const before = items[index];
      expect(item.left).toBeGreaterThanOrEqual(before.at + before.width);
    }
  });

  it("keeps the lower of two bars clear of what comes after", () => {
    const { items } = row(
      [
        planOf("kayaks", [14, 17]),
        planOf("a look in the vintage shops", [16, 18]),
        planOf("dinner", [18, 20]),
      ],
      { width: 900, isWide: true },
    );
    const [shops, dinner] = ["a look in the vintage shops", "dinner"].map(
      (key) => items.find((item) => item.key === key),
    );
    expect(shops?.half).toBe(1);
    expect((shops?.at ?? 0) + (shops?.width ?? 0)).toBeLessThanOrEqual(
      dinner?.left ?? 0,
    );
  });

  it("leaves out moments and the stay, which is the house at the end", () => {
    const { items } = row([
      planOf("check out", [11, 11], { isMoment: true }),
      planOf("inn", [15, 15.25], { isStay: true }),
    ]);
    expect(items).toEqual([]);
  });
});

describe("namesOf", () => {
  const plans = [
    planOf("Coffee", [9, 10]),
    planOf("Museum", [11, 13], { status: "booked" }),
    planOf("Perhaps a spa", [15, 16], { status: "idea" }),
    planOf("Dinner", [19, 21], { status: "booked" }),
  ];

  it("names them in their order and leaves the maybes out", () => {
    expect(namesOf({ plans }, 60)).toEqual({
      names: "Coffee, Museum, Dinner",
      more: 0,
    });
  });

  it("keeps what is booked where there is no room for all", () => {
    expect(namesOf({ plans }, 20)).toEqual({
      names: "Museum, Dinner",
      more: 1,
    });
  });

  it("says a maybe when there is nothing else", () => {
    expect(namesOf({ plans: [plans[2]] }, 60).names).toBe("Perhaps a spa");
  });
});

describe("freeSpot", () => {
  const taken = [{ from: 100, to: 200 }];

  it("takes the place it wants when that is free", () => {
    expect(freeSpot(taken, 50, 220, 0, 400)).toBe(220);
  });

  it("goes after what is in the way, and before it as a last resort", () => {
    expect(freeSpot(taken, 50, 150, 0, 400)).toBe(200);
    expect(freeSpot(taken, 50, 150, 0, 220)).toBe(0);
    expect(freeSpot(taken, 500, 150, 0, 400)).toBeNull();
  });
});
