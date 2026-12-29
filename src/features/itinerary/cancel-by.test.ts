import { describe, expect, it } from "vitest";
import { cancelBy, findCancelBy } from "./cancel-by";

const NOW = "2026-12-28T19:10";
const say = (day: string, time: string | null, now = NOW) =>
  cancelBy("booked", { day, time }, now);

describe("cancelBy", () => {
  it("gives the day and hour while there is time", () => {
    expect(say("2027-01-05", "16:00")).toEqual({
      level: "later",
      text: "Free to cancel until Tue, Jan 5, 4 PM",
    });
    expect(say("2027-01-05", null)?.text).toBe(
      "Free to cancel until Tue, Jan 5",
    );
  });

  it("is soon from three days before, and counts hours on the last day", () => {
    expect(say("2026-12-31", "19:11")?.level).toBe("later");
    expect(say("2026-12-31", "19:10")?.level).toBe("soon");
    expect(say("2026-12-29", "19:11")?.level).toBe("soon");
    expect(say("2026-12-29", "16:00")).toEqual({
      level: "today",
      text: "Free to cancel for 20 more hours",
    });
    expect(say("2026-12-28", "20:15")?.text).toBe(
      "Free to cancel for 1 more hour",
    );
    expect(say("2026-12-28", "19:40")?.text).toBe(
      "Free to cancel for less than an hour",
    );
  });

  it("warns about a day without an hour from the start of that day", () => {
    expect(say("2026-12-29", null)).toEqual({
      level: "today",
      text: "Free to cancel until tomorrow",
    });
    expect(say("2026-12-28", null)?.text).toBe("Free to cancel until today");
    expect(say("2026-12-27", null)).toBeNull();
  });

  it("goes once the moment has passed", () => {
    expect(say("2026-12-28", "19:10")).toBeNull();
    expect(say("2026-12-28", "08:00")).toBeNull();
  });

  it("is only for a plan that still stands", () => {
    const until = { day: "2026-12-30", time: "16:00" };
    expect(cancelBy("planned", until, NOW)?.level).toBe("soon");
    for (const status of ["idea", "done", "skipped"] as const) {
      expect(cancelBy(status, until, NOW)).toBeNull();
    }
    expect(cancelBy("booked", null, NOW)).toBeNull();
  });
});

describe("findCancelBy", () => {
  const around = { from: "2027-01-01", to: "2027-01-03" };

  it.each([
    [
      "Cancel free of charge until December 29, 2026.",
      { day: "2026-12-29", time: null },
    ],
    [
      "Free cancellation until 4:00 PM on December 30, 2026",
      { day: "2026-12-30", time: "16:00" },
    ],
    [
      "Free cancellation before Dec 30, 2026 at 3:00 p.m. After that, a fee applies.",
      { day: "2026-12-30", time: "15:00" },
    ],
    [
      "Fully refundable until Dec 28, 2026, 11:59 PM",
      { day: "2026-12-28", time: "23:59" },
    ],
    [
      "Cancel before 3:00 PM on Dec 27 for a full refund.",
      { day: "2026-12-27", time: "15:00" },
    ],
  ])("reads %s", (text, moment) => {
    expect(findCancelBy(text, around)).toEqual(moment);
  });

  it("leaves anything less certain to the person", () => {
    for (const text of [
      "Cancel 48 Hours prior to 4pm day of arrival to avoid a charge.",
      "Need to make a change? Modify or cancel up to 2 hours before.",
      "If you cancel by December 29, 2026 you will be charged one night.",
      "Non-refundable. Check-in: January 1, 2027",
      "Free cancellation until 24 hours before arrival. Your stay is confirmed. Check-in January 1, 2027 at 4:00 PM",
    ]) {
      expect(findCancelBy(text, around)).toBeNull();
    }
  });
});
