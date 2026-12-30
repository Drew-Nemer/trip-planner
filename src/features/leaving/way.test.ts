import { expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { placeToGo } from "./way";

const ride = (title: string, over: Partial<Activity> = {}) =>
  ({
    title,
    category: "travel",
    travel_mode: null,
    start_time: null,
    end_time: "14:40:00",
    location: null,
    arrives_at: null,
    ...over,
  }) as Activity;
const LODGE = "Pine Lodge, Dorset, VT";
const STOP = "South Station, Boston, MA";

it("is where a coach leaves from, and never the lodge instead", () => {
  const coach = ride("Coach to Dorset", { travel_mode: "bus" });
  expect(placeToGo(coach, undefined, LODGE)).toBeNull();
  expect(placeToGo({ ...coach, location: STOP }, undefined, LODGE)).toBe(STOP);
  const named = ride("Coach arrives in Dorset", {
    travel_mode: "bus",
    location: "Dorset, VT",
  });
  expect(placeToGo(named, undefined, LODGE)).toBeNull();
});

it("is the next stay for a drive there, or with no ride at all", () => {
  expect(placeToGo(ride("Drive to Dorset"), undefined, LODGE)).toBe(LODGE);
  expect(placeToGo(null, undefined, LODGE)).toBe(LODGE);
  expect(placeToGo(ride("Drive home"), undefined, null)).toBeNull();
});
