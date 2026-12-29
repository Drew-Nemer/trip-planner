import { describe, expect, it } from "vitest";
import { whereInDay } from "@/features/now/where";
import type { Activity } from "@/lib/database.types";
import { questionAt } from "./asking";
import { leavingsOf } from "./leavings";
import type { Reached, Said } from "./steps";

const plan = (id: string, day: string, over: Partial<Activity>) =>
  ({
    id,
    title: id,
    category: "activity",
    status: "planned",
    day,
    start_time: null,
    end_time: null,
    end_day: null,
    leave_at: null,
    location: null,
    arrives_at: null,
    travel_mode: null,
    travel_minutes: null,
    confirmation: null,
    goes_to: null,
    on_shelf: false,
    created_at: "2026-12-01T00:00:00Z",
    ...over,
  }) as Activity;

const FRI = "2027-01-01";
const SAT = "2027-01-02";
const SUN = "2027-01-03";
const trip = { start_date: FRI, end_date: SUN };

const flight = plan("Flight to Seattle", FRI, {
  category: "travel",
  status: "booked",
  start_time: "13:00:00",
  end_time: "16:10:00",
});
const hotel = plan("Harbor Hotel", FRI, {
  category: "lodging",
  start_time: "15:00:00",
  end_day: SAT,
  end_time: "11:00:00",
});
const lesson = plan("Ski lesson", SAT, {
  status: "booked",
  start_time: "14:00:00",
  end_time: "16:00:00",
});
const lodge = plan("Pine Lodge", SAT, { category: "lodging", end_day: SUN });
const all = [flight, hotel, lesson, lodge];

const said = (step: Reached, { id, day }: Activity, on = day): Said => ({
  leave_on: on,
  plan_id: id,
  step,
});

function asks(
  now: string,
  { plans = all, done = false, told = [] as Said[] } = {},
) {
  const where = whereInDay({ trip, plans, timings: new Map(), now });
  const leavings = leavingsOf(trip, plans).map((one) => ({ ...one, done }));
  const found = questionAt({ plans, leavings, said: told, now, where });
  return found && `${found.step} ${found.plan.id}`;
}

describe("checking in", () => {
  it("is asked about once they have arrived, and not for ever", () => {
    // From three, but they are in the air until ten past four.
    expect(asks(`${FRI}T15:30`)).toBe(null);
    expect(asks(`${FRI}T16:10`)).toBe("check-in Harbor Hotel");
    expect(asks(`${FRI}T20:05`)).toBe("check-in Harbor Hotel");
    expect(asks(`${FRI}T20:10`)).toBe(null);
  });
  it("comes sooner when they landed early", () => {
    const told = [said("here", flight)];
    expect(asks(`${FRI}T14:50`, { told })).toBe(null);
    expect(asks(`${FRI}T15:30`, { told })).toBe("check-in Harbor Hotel");
  });
  it("is asked from three when the stay says no time", () => {
    const plans = [{ ...hotel, start_time: null }];
    expect(asks(`${FRI}T14:59`, { plans })).toBe(null);
    expect(asks(`${FRI}T15:00`, { plans })).toBe("check-in Harbor Hotel");
  });
  it("is never asked again once they said so", () => {
    const told = [said("check-in", hotel)];
    expect(asks(`${FRI}T16:30`, { told })).toBe(null);
  });
  it("waits for the end of a lesson", () => {
    const told = [said("check-out", hotel, SAT)];
    expect(asks(`${SAT}T15:30`, { told })).toBe(null);
    expect(asks(`${SAT}T16:00`, { told })).toBe("check-in Pine Lodge");
  });
});

describe("checking out", () => {
  it("is asked about from the time to be out", () => {
    expect(asks(`${SAT}T10:59`)).toBe(null);
    expect(asks(`${SAT}T11:00`)).toBe("check-out Harbor Hotel");
    expect(asks(`${SAT}T12:30`)).toBe(null);
  });
  it("comes a little sooner once everything is in the bags", () => {
    expect(asks(`${SAT}T10:30`, { done: true })).toBe("check-out Harbor Hotel");
    expect(asks(`${SAT}T10:29`, { done: true })).toBe(null);
  });
  it("is asked as they drive off, but not in the middle of a tour", () => {
    const drive = plan("Drive home", SAT, {
      category: "travel",
      start_time: "11:00:00",
      end_time: "15:00:00",
    });
    const tour = plan("City tour", SAT, {
      start_time: "10:30:00",
      end_time: "12:00:00",
    });
    const at = (time: string, other: Activity) =>
      asks(`${SAT}T${time}`, { plans: [hotel, other] });
    expect(at("11:05", drive)).toBe("check-out Harbor Hotel");
    expect(at("11:05", tour)).toBe(null);
    expect(at("12:00", tour)).toBe("check-out Harbor Hotel");
  });
  it("needs no asking from the train", () => {
    const train = plan("Train to Portland", SAT, {
      category: "travel",
      start_time: "11:40:00",
    });
    const plans = [...all, train];
    expect(asks(`${SAT}T11:30`, { plans })).toBe("check-out Harbor Hotel");
    const told = [said("board", train)];
    expect(asks(`${SAT}T11:30`, { plans, told })).toBe(null);
  });
});

describe("being there", () => {
  it("is only asked about what is booked", () => {
    expect(asks(`${SAT}T13:54`)).toBe(null);
    expect(asks(`${SAT}T13:55`)).toBe("here Ski lesson");
    expect(asks(`${SAT}T14:30`)).toBe(null);
    const free = { ...lesson, status: "planned" as const };
    expect(asks(`${SAT}T14:00`, { plans: [hotel, free] })).toBe(null);
    const coded = { ...free, confirmation: "8JK2LM" };
    expect(asks(`${SAT}T14:00`, { plans: [hotel, coded] })).toBe(
      "here Ski lesson",
    );
    const skipped = { ...coded, status: "skipped" as const };
    expect(asks(`${SAT}T14:00`, { plans: [hotel, skipped] })).toBe(null);
  });
  it("is asked at the end of a journey, unless checking in says it", () => {
    const early = { ...flight, start_time: "09:00:00", end_time: "12:10:00" };
    expect(asks(`${FRI}T12:10`, { plans: [early, hotel] })).toBe(
      "here Flight to Seattle",
    );
    expect(asks(`${FRI}T13:10`, { plans: [early, hotel] })).toBe(null);
    expect(asks(`${FRI}T16:10`)).toBe("check-in Harbor Hotel");
  });
  it("settles what came before it", () => {
    const plans = [hotel, { ...lesson, start_time: "11:30:00" }];
    expect(asks(`${SAT}T11:20`, { plans })).toBe("check-out Harbor Hotel");
    const told = [said("here", lesson)];
    // Nobody is asked about the room from the ski slope.
    expect(asks(`${SAT}T11:40`, { plans, told })).toBe(null);
  });
});
