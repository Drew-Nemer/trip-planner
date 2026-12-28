import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { legMinutes, waitBetween } from "./legs";

const leg = (fields: Partial<Activity>): Activity =>
  ({
    id: "leg",
    title: "Train",
    category: "travel",
    status: "booked",
    day: "2027-01-03",
    start_time: null,
    end_time: null,
    ...fields,
  }) as Activity;

describe("legMinutes", () => {
  it("is the time from leaving to arriving", () => {
    expect(legMinutes({ start_time: "11:30", end_time: "19:43" })).toBe(493);
  });

  it("runs past midnight", () => {
    expect(legMinutes({ start_time: "22:15", end_time: "06:05" })).toBe(470);
  });

  it("is unknown without both times", () => {
    expect(legMinutes({ start_time: "11:30", end_time: null })).toBeNull();
  });
});

describe("waitBetween", () => {
  const train = leg({ start_time: "13:25", end_time: "14:40" });
  const flight = leg({ title: "Flight", start_time: "17:05" });

  it("is the time from one leg arriving to the next leaving", () => {
    expect(waitBetween(train, flight)).toBe(145);
  });

  it("is negative when the next leg leaves before the first gets in", () => {
    expect(waitBetween(train, leg({ start_time: "14:20" }))).toBe(-20);
  });

  it("is only for two legs, on the same day, with both times known", () => {
    const lunch = leg({ category: "food", start_time: "15:00" });
    expect(waitBetween(train, lunch)).toBeNull();
    expect(waitBetween(lunch, flight)).toBeNull();
    expect(waitBetween(undefined, flight)).toBeNull();
    expect(waitBetween(leg({ start_time: "13:25" }), flight)).toBeNull();
    expect(waitBetween(train, leg({ day: "2027-01-04" }))).toBeNull();
    expect(
      waitBetween(train, leg({ status: "idea", start_time: "17:05" })),
    ).toBeNull();
  });

  it("says nothing after a leg that arrives the next morning", () => {
    const overnight = leg({ start_time: "22:15", end_time: "06:05" });
    expect(waitBetween(overnight, leg({ start_time: "23:00" }))).toBeNull();
  });
});
