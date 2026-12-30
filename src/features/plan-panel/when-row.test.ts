import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import type { TrackStop } from "./track";
import { stayRows, whenRow } from "./when-row";

const plan = (fields: Partial<Activity>) =>
  ({
    id: "plan",
    title: "Dinner by the fire",
    category: "food",
    status: "planned",
    day: "2027-01-01",
    start_time: "19:00:00",
    end_time: "21:00:00",
    end_day: null,
    location: null,
    arrives_at: null,
    goes_to: null,
    travel_mode: null,
    place_at: null,
    ...fields,
  }) as Activity;

const row = (
  fields: Partial<Activity>,
  stops: TrackStop[] = [],
  isLong = false,
) => whenRow(plan(fields), stops, isLong);

describe("whenRow", () => {
  it("says the day and the time, and when to leave", () => {
    expect(
      row({}, [
        { at: "18:35", label: "Leave" },
        { at: "19:00:00", label: "Dinner" },
      ]),
    ).toEqual({ title: "Friday, 7 to 9 PM", detail: "Leave at 6:35 PM" });
  });

  it("says the half of the day twice only where it changes", () => {
    expect(row({ start_time: "10:30:00", end_time: "12:00:00" }).title).toBe(
      "Friday, 10:30 AM to 12 PM",
    );
    expect(row({ end_time: null }).title).toBe("Friday, 7 PM");
  });

  it("names the day it ends on when that is the next one", () => {
    expect(row({ end_time: "00:30:00" }).title).toBe(
      "Friday, 7 PM to Sat 12:30 AM",
    );
  });

  it("says the date where the trip has more than one Friday", () => {
    expect(row({}, [], true).title).toBe("Fri, Jan 1, 7 to 9 PM");
  });

  it("has getting ready before leaving", () => {
    expect(
      row({}, [
        { at: "17:50", label: "Get ready" },
        { at: "18:35", label: "Leave" },
        { at: "19:00:00", label: "Dinner" },
      ]).detail,
    ).toBe("Get ready at 5:50 PM, leave at 6:35 PM");
  });

  it("says a part of the day, or that there is no time yet", () => {
    const loose = { start_time: null, end_time: null };
    expect(row({ ...loose, place_at: 540 }).title).toBe("Friday morning");
    expect(row({ ...loose, place_at: 540 }, [], true).title).toBe(
      "Fri, Jan 1, morning",
    );
    expect(row({ ...loose, place_at: 750 }).title).toBe("Friday, around lunch");
    expect(row(loose)).toEqual({
      title: "Friday",
      detail: "No time yet",
    });
  });

  it("says where a journey goes and how long it takes", () => {
    const train = {
      category: "travel" as const,
      title: "Train to New York",
      start_time: "10:10:00",
      end_time: "14:05:00",
      location: "South Station, Boston",
      arrives_at: "Moynihan Train Hall",
    };
    const stops = [
      { at: "09:20", label: "Leave" },
      { at: "10:10:00", label: "South Station", gap: "3 hr 55 min" },
      { at: "14:05:00", label: "Moynihan Train Hall" },
    ];
    expect(row(train, stops)).toEqual({
      title: "Friday, 10:10 AM to 2:05 PM",
      detail:
        "Leave at 9:20 AM. South Station to Moynihan Train Hall, 3 hr 55 min",
    });
    // A drive says "Leave" at its own start, which its time says already.
    expect(
      row({ ...train, title: "Drive up", travel_mode: "drive" }, [
        { at: "10:10:00", label: "Leave", gap: "3 hr 55 min" },
        { at: "14:05:00", label: "Pine Lodge" },
      ]).detail,
    ).toBe("3 hr 55 min");
  });

  it("knows a journey of which only the arrival is known", () => {
    expect(
      row(
        {
          category: "travel",
          title: "Coach arrives in Dorset",
          start_time: "16:10:00",
          end_time: null,
        },
        [{ at: "16:10:00", label: "Arrives" }],
      ),
    ).toEqual({ title: "Friday, arrives 4:10 PM", detail: null });
  });
});

describe("stayRows", () => {
  const stay = {
    day: "2027-01-15",
    end_day: "2027-01-17",
    start_time: "15:00:00",
    end_time: "11:00:00",
  };

  it("says both days, their hours and how many nights", () => {
    expect(stayRows(stay)).toEqual({
      checkIn: { title: "Check in Friday, 3 PM", detail: "Jan 15, 2 nights" },
      checkOut: { title: "Check out Sunday, 11 AM", detail: "Jan 17" },
    });
  });

  it("leaves out an hour nobody typed", () => {
    const { checkIn, checkOut } = stayRows({
      ...stay,
      end_day: "2027-01-16",
      start_time: null,
      end_time: null,
    });
    expect(checkIn).toEqual({
      title: "Check in Friday",
      detail: "Jan 15, 1 night",
    });
    expect(checkOut.title).toBe("Check out Saturday");
  });

  it("asks for the day of checking out", () => {
    const { checkIn, checkOut } = stayRows({ ...stay, end_day: null });
    expect(checkIn.detail).toBe("Jan 15");
    expect(checkOut).toEqual({ title: "Check out", detail: "Which day?" });
  });
});
