import { describe, expect, it } from "vitest";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { composeReminders } from "./compose";

const plan = (id: string, fields: Partial<Activity>) =>
  ({
    id,
    title: "Plan",
    category: "activity",
    status: "planned",
    day: "2027-01-02",
    start_time: null,
    ...fields,
  }) as Activity;

const leaving = (leaveBy: string | null): PlanTiming => ({
  travelMinutes: 25,
  guess: false,
  spareMinutes: 10,
  departs: null,
  from: "Pine Lodge",
  leaveBy,
  getReadyBy: null,
  changing: false,
  mode: "drive",
  locked: false,
});

const VERMONT = () => "America/New_York";

/** Kind, the UTC minute it is sent, and its title. */
const said = (
  plans: Activity[],
  timings: Record<string, PlanTiming>,
  zone: Parameters<typeof composeReminders>[2] = VERMONT,
) =>
  composeReminders(plans, new Map(Object.entries(timings)), zone).map(
    (one) =>
      `${one.kind} ${one.send_at.toISOString().slice(0, 16)} ${one.title}`,
  );

const dinner = plan("dinner", {
  title: "Dinner at Harrison's",
  category: "food",
  start_time: "18:45:00",
});
const lesson = plan("lesson", { title: "Ski lesson", start_time: "09:00:00" });

describe("composeReminders", () => {
  it("speaks before each leaving, and the evening before of the first", () => {
    expect(
      said([dinner, lesson], {
        dinner: leaving("18:15"),
        lesson: leaving("08:25"),
      }),
    ).toEqual([
      "leave 2027-01-02T13:15 Leave by 8:25 AM for the ski lesson",
      "evening 2027-01-02T01:00 Tomorrow: leave by 8:25 AM for the ski lesson",
      "leave 2027-01-02T23:05 Leave by 6:15 PM for dinner at Harrison's",
    ]);
  });

  it("speaks of tomorrow even when tonight's dinner is still to come", () => {
    const late = plan("late", {
      title: "Dinner",
      day: "2027-01-01",
      start_time: "20:30:00",
    });
    const evening = composeReminders(
      [late, lesson],
      new Map([
        ["late", leaving("20:00")],
        ["lesson", leaving("08:25")],
      ]),
      VERMONT,
    ).find((one) => one.kind === "evening" && one.day === "2027-01-02");
    expect(evening?.activity_id).toBe("lesson");
  });

  it("asks for an alarm only for an early start", () => {
    const body = (leaveBy: string) =>
      composeReminders(
        [lesson],
        new Map([["lesson", leaving(leaveBy)]]),
        VERMONT,
      ).find((one) => one.kind === "evening")?.body;
    expect(body("08:25")).toMatch(/^Set your wake-up alarm in Clock\. 25 min/);
    expect(body("11:00")).toMatch(/^25 min drive/);
  });

  it("is useless soon after it was time to go", () => {
    const [leave, evening] = composeReminders(
      [dinner],
      new Map([["dinner", leaving("18:15")]]),
      VERMONT,
    );
    expect(leave.useless_after.toISOString()).toBe("2027-01-02T23:20:00.000Z");
    expect(evening.useless_after.toISOString()).toBe(
      "2027-01-02T03:30:00.000Z",
    );
  });

  it("says nothing where there is nothing to say", () => {
    const maybe = { ...dinner, id: "maybe", status: "idea" as const };
    const skipped = { ...dinner, id: "skipped", status: "skipped" as const };
    const done = { ...dinner, id: "done", status: "done" as const };
    const timings = {
      maybe: leaving("18:15"),
      skipped: leaving("18:15"),
      done: leaving("18:15"),
      dinner: leaving(null),
    };
    expect(said([maybe, skipped, done, dinner, lesson], timings)).toEqual([]);
    expect(said([dinner], { dinner: leaving("18:15") }, () => null)).toEqual(
      [],
    );
  });
});
