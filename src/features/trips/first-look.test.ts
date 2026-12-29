import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { firstLook, whoComes } from "./first-look";

const plan = (day: string, start_time: string | null) =>
  ({ day, start_time }) as Activity;
const look = (
  name: string,
  person_id: string | null,
  rest: Partial<{ day: string; day_place: number; plans: Activity[] }> = {},
) => ({ name, person_id, day: null, day_place: null, plans: [], ...rest });

const dinner = look("Dinner", "nora", {
  plans: [plan("2027-01-02", "19:00:00")],
});
const drive = look("Drive", "nora", {
  plans: [plan("2027-01-01", "09:30:00")],
});
const loose = look("Not for a day yet", "nora");

describe("firstLook", () => {
  it("is what they put on first, whatever was made first", () => {
    expect(firstLook([loose, dinner, drive], "nora", "nora")).toBe(drive);
    expect(firstLook([loose], "nora", "nora")).toBe(loose);
  });

  it("counts a look that goes with a day instead of a plan", () => {
    const morning = look("Morning", "nora", {
      day: "2027-01-01",
      day_place: 8 * 60,
    });
    expect(firstLook([drive, morning], "nora", "nora")).toBe(morning);
  });

  it("gives nobody's look to the one who leads, and never someone else's", () => {
    const anyones = look("Anyone's", null);
    expect(firstLook([anyones], "nora", "nora")).toBe(anyones);
    expect(firstLook([anyones, dinner], "theo", "nora")).toBeUndefined();
  });
});

describe("whoComes", () => {
  const nora = { id: "nora" };
  const theo = { id: "theo" };
  const goes = (...goers: string[]) =>
    ({ goers: goers.length > 0 ? goers : null, status: "planned" }) as Activity;

  it("is everyone, unless no plan leaves room for someone", () => {
    expect(whoComes([nora, theo], [])).toEqual([nora, theo]);
    expect(whoComes([nora, theo], [goes("nora"), goes()])).toEqual([
      nora,
      theo,
    ]);
    expect(whoComes([nora, theo], [goes("nora"), goes("nora")])).toEqual([
      nora,
    ]);
  });

  it("never leaves a trip without anyone", () => {
    expect(whoComes([nora], [goes("someone since deleted")])).toEqual([nora]);
  });
});
