import { describe, expect, it } from "vitest";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import type { TripFinding } from "./finding";
import { EVERYONE, type GoersOf } from "./goers";
import { asLetOff } from "./let-off";
import { plan } from "./test-plans";

const timing = (leaveBy: string | null, getReadyBy: string | null = null) =>
  ({
    travelMinutes: 38,
    guess: true,
    spareMinutes: 7,
    departs: null,
    from: "Skating",
    leaveBy,
    getReadyBy,
    changing: false,
    mode: "walk",
    locked: false,
  }) satisfies PlanTiming;

const skating = plan({
  title: "Skating",
  start_time: "11:00",
  end_time: "12:30",
});
const lunch = plan({ title: "Lunch", start_time: "13:00" });

function shown(
  plans: Activity[],
  of: PlanTiming,
  findings: Pick<TripFinding, "kind" | "on">[] = [],
  goersOf: GoersOf = EVERYONE,
) {
  const last = plans[plans.length - 1];
  return asLetOff(plans, new Map([[last.id, of]]), findings, goersOf).get(
    last.id,
  );
}

describe("asLetOff", () => {
  it("sets off once the plan before is over", () => {
    expect(shown([skating, lunch], timing("12:15"))?.leaveBy).toBe("12:30");
  });

  it("gets ready once the plan before is over, too", () => {
    expect(shown([skating, lunch], timing("12:40", "12:25"))?.getReadyBy).toBe(
      "12:30",
    );
  });

  it("waits for a ride to get in, also without a time for that", () => {
    const ride = plan({
      title: "Taxi to the lodge",
      category: "travel",
      start_time: "12:00",
    });
    const rides = new Map([
      [ride.id, { minutes: 23, guess: false, locked: false }],
    ]);
    const timings = new Map([[lunch.id, timing("12:15")]]);
    expect(
      asLetOff([ride, lunch], timings, [], EVERYONE, rides).get(lunch.id)
        ?.leaveBy,
    ).toBe("12:25");
  });

  it("leaves a time alone that comes after the plan before", () => {
    expect(shown([skating, lunch], timing("12:45"))?.leaveBy).toBe("12:45");
  });

  it("keeps the time to have left where the lateness is said", () => {
    const late = [{ kind: "tight" as const, on: lunch.id }];
    expect(shown([skating, lunch], timing("12:15"), late)?.leaveBy).toBe(
      "12:15",
    );
  });

  it("keeps a time to leave that was typed in", () => {
    const typed = { ...lunch, leave_at: "12:15" };
    expect(shown([skating, typed], timing("12:15"))?.leaveBy).toBe("12:15");
  });

  it("is not kept from it by something else that is said", () => {
    const unbooked = [{ kind: "not-booked" as const, on: lunch.id }];
    expect(shown([skating, lunch], timing("12:15"), unbooked)?.leaveBy).toBe(
      "12:30",
    );
  });

  it("does not wait for a day of skiing with lunch in the middle", () => {
    const skiing = plan({
      title: "Skiing",
      start_time: "09:00",
      end_time: "16:00",
    });
    expect(shown([skiing, lunch], timing("12:15"))?.leaveBy).toBe("12:15");
  });

  it("does not wait for somebody else, or for what is not happening", () => {
    const goersOf: GoersOf = ({ id }) => (id === lunch.id ? ["a"] : ["b"]);
    expect(shown([skating, lunch], timing("12:15"), [], goersOf)?.leaveBy).toBe(
      "12:15",
    );
    expect(
      shown([{ ...skating, status: "skipped" }, lunch], timing("12:15"))
        ?.leaveBy,
    ).toBe("12:15");
  });
});
