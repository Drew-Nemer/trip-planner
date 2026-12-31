import { describe, expect, it } from "vitest";
import { dayAtRest, wayOf } from "./sliding";

describe("wayOf", () => {
  it("waits until a finger has gone somewhere", () => {
    expect(wayOf(6, 7)).toBe("wait");
  });

  it("keeps the days for a flick up or down that leans to the side", () => {
    expect(wayOf(9, -40)).toBe("hours");
    expect(wayOf(-30, 32)).toBe("hours");
  });

  it("slides the days for a swipe that leans up or down", () => {
    expect(wayOf(-40, 9)).toBe("days");
    expect(wayOf(32, -30)).toBe("days");
  });
});

describe("dayAtRest", () => {
  const four = { width: 120, last: 1 };
  const many = { width: 120, last: 11 };

  it("goes to the nearest day when let go slowly", () => {
    expect(dayAtRest({ ...many, left: 290, speed: 0 })).toBe(2);
    expect(dayAtRest({ ...many, left: 310, speed: -0.05 })).toBe(3);
  });

  it("goes at least one day on with a flick", () => {
    expect(dayAtRest({ ...many, left: 260, speed: 0.2 })).toBe(3);
    expect(dayAtRest({ ...many, left: 220, speed: -0.2 })).toBe(1);
  });

  it("goes several days on with a fast one", () => {
    expect(dayAtRest({ ...many, left: 260, speed: 1.6 })).toBe(6);
  });

  it("stays among the days there are", () => {
    expect(dayAtRest({ ...four, left: 118, speed: 2 })).toBe(1);
    expect(dayAtRest({ ...four, left: 30, speed: -2 })).toBe(0);
  });
});
