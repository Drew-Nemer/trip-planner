import { describe, expect, it } from "vitest";
import type { ReadPlan } from "@/features/confirmations/read";
import {
  dinner,
  FRI,
  lodge,
  MON,
  plan,
  SAT,
  SUN,
} from "@/features/itinerary/test-plans";
import { unbookedFor } from "./unbooked";

const read = (fields: Partial<ReadPlan>): ReadPlan => ({
  title: "Reservation",
  category: "food",
  day: SAT,
  start_time: null,
  end_time: null,
  end_day: null,
  location: null,
  confirmation: "CODE1",
  phone: null,
  url: null,
  entry: null,
  entry_ready: false,
  notes: null,
  cancel_day: null,
  cancel_time: null,
  ...fields,
});
const travel = "travel" as const;

describe("unbookedFor", () => {
  it("finds the coach for a bus ticket, typed as the time it gets in", () => {
    const coach = plan({
      title: "Coach to the valley",
      category: travel,
      start_time: "14:40",
    });
    const shuttle = plan({
      title: "Shuttle to the lodge",
      category: travel,
      start_time: "15:00",
    });
    const ticket = read({
      title: "Bus to Pine Valley",
      category: travel,
      start_time: "10:15",
      end_time: "14:35",
    });
    expect(unbookedFor([shuttle, coach], ticket)).toBe(coach);
    expect(unbookedFor([coach], { ...ticket, day: SUN })).toBeNull();
    expect(
      unbookedFor([{ ...coach, status: "booked", confirmation: "X" }], ticket),
    ).toBeNull();
  });

  it("takes a dinner that says no place, and not one that names another", () => {
    const table = read({ title: "Dinner at Example Inn", start_time: "19:30" });
    const open = dinner({ title: "Dinner at a cute pub" });
    const elsewhere = dinner({ title: "Dinner at The Sample Room" });
    expect(unbookedFor([elsewhere, open], table)).toBe(open);
    expect(unbookedFor([elsewhere], table)).toBeNull();
    expect(
      unbookedFor(
        [dinner({ title: "Lunch", start_time: "12:00", end_time: "13:00" })],
        table,
      ),
    ).toBeNull();
  });

  it("goes by the name of an activity, and by the hour between two", () => {
    const riding = plan({ title: "Horse riding", start_time: "10:00" });
    const ski = plan({ title: "Ski lesson", start_time: "13:00" });
    const early = plan({ title: "Ski lesson", start_time: "09:00" });
    const ride = read({ title: "Guided horseback ride", category: "activity" });
    expect(unbookedFor([ski, riding], ride)).toBe(riding);
    const lesson = read({
      title: "Beginner skiing class",
      category: "activity",
      start_time: "09:30",
    });
    expect(unbookedFor([ski, early], lesson)).toBe(early);
    expect(
      unbookedFor([riding, ski], { ...ride, title: "Snowmobile tour" }),
    ).toBeNull();
  });

  it("finds a stay by its nights", () => {
    const stay = lodge({
      title: "The lodge",
      status: "planned",
      confirmation: null,
    });
    const room = read({
      title: "Example Mountain Resort",
      category: "lodging",
      day: FRI,
      end_day: SUN,
    });
    expect(unbookedFor([stay], room)).toBe(stay);
    expect(
      unbookedFor([stay], { ...room, day: MON, end_day: null }),
    ).toBeNull();
    expect(unbookedFor([{ ...stay, title: "Pine Lodge" }], room)).toBeNull();
  });

  it("leaves ideas without a day out", () => {
    const idea = dinner({ status: "idea", on_shelf: true });
    expect(
      unbookedFor([idea], read({ title: "Dinner at Example Inn" })),
    ).toBeNull();
  });
});
