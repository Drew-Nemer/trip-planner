import { describe, expect, it } from "vitest";
import {
  dinner,
  lodge,
  plan,
  skating,
  TRIP,
} from "@/features/itinerary/test-plans";
import { checkTrip } from "@/features/itinerary/trip-check";
import type { Activity } from "@/lib/database.types";
import { stillOpen } from "./open";

const openIn = (one: Activity, others: Activity[] = []) =>
  stillOpen(checkTrip(TRIP, [one, ...others]), one)?.words ?? null;

describe("stillOpen", () => {
  it("marks what is meant to be booked and isn't", () => {
    const coach = { title: "Coach to the valley", category: "travel" } as const;
    expect(openIn(plan({ ...coach, start_time: "14:40" }))).toBe(
      "Not booked yet",
    );
    expect(openIn(dinner())).toBe("Not booked yet");
    expect(openIn(dinner({ start_time: null, end_time: null }))).toBe(
      "Not booked yet",
    );
    expect(openIn(plan({ title: "Horseback riding" }))).toBe("Not booked yet");
    expect(openIn(lodge({ status: "planned", confirmation: null }))).toBe(
      "Not booked yet",
    );
  });

  it("says which hour of a journey is missing", () => {
    const detail = (fields: Partial<Activity>) => {
      const one = plan({
        title: "Coach to the valley",
        category: "travel",
        ...fields,
      });
      return stillOpen(checkTrip(TRIP, [one]), one)?.detail;
    };
    expect(detail({ start_time: "09:00" })).toBe("When it gets in is open too");
    expect(detail({ end_time: "14:40" })).toBe("When it leaves is open too");
    expect(
      detail({ title: "Coach arrives in the valley", start_time: "14:40" }),
    ).toBe("When it leaves is open too");
    expect(detail({})).toBe("Its times are open too");
    expect(detail({ start_time: "09:00", end_time: "14:40" })).toBeNull();
  });

  it("leaves the rest alone", () => {
    expect(openIn(dinner({ status: "booked" }))).toBeNull();
    expect(openIn(dinner({ confirmation: "ABC123" }))).toBeNull();
    expect(openIn(dinner({ status: "idea" }))).toBeNull();
    expect(openIn(dinner({ title: "Cook dinner" }))).toBeNull();
    expect(openIn(dinner({ goes_to: "stay" }))).toBeNull();
    expect(openIn(dinner({ start_time: "12:30", title: "Lunch" }))).toBeNull();
    expect(openIn(skating())).toBeNull();
    expect(openIn(skating({ notes: "Shower and showroom after" }))).toBeNull();
    expect(
      openIn(skating({ notes: "Tickets, no reservation needed" })),
    ).toBeNull();
    expect(
      openIn(
        lodge({ title: "Sam’s place", status: "planned", confirmation: null }),
      ),
    ).toBeNull();
  });

  it("marks a booking without its times", () => {
    const bus = plan({
      title: "Bus north",
      category: "travel",
      status: "booked",
    });
    expect(openIn(bus)).toBe("No time yet");
    expect(openIn({ ...bus, start_time: "09:00" })).toBe(
      "One of its times is missing",
    );
    expect(
      openIn({ ...bus, start_time: "09:00", end_time: "12:00" }),
    ).toBeNull();
  });

  it("is said about one plan once", () => {
    const train = plan({
      title: "Train home",
      category: "travel",
      notes: "Buy the tickets at the station",
    });
    const about = checkTrip(TRIP, [train]).filter(({ kind }) =>
      /booked|booking/.test(kind),
    );
    expect(about).toHaveLength(1);
  });

  it("says which of a journey's times is open too", () => {
    const detail = (times: Partial<Activity>) => {
      const coach = plan({ title: "Coach home", category: "travel", ...times });
      return stillOpen(checkTrip(TRIP, [coach]), coach)?.detail;
    };
    expect(detail({})).toBe("Its times are open too");
    expect(detail({ start_time: "15:00" })).toBe("When it gets in is open too");
    expect(detail({ start_time: "15:00", end_time: "18:00" })).toBeNull();
  });
});
