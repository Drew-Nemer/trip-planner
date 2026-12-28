import { describe, expect, it } from "vitest";
import { isMoment } from "@/features/itinerary/kinds";
import type { Activity } from "@/lib/database.types";
import {
  covered,
  daysShown,
  foldsOf,
  hourLabel,
  hoursShown,
  isView,
  layOutDay,
  minutesOf,
  pile,
  sideBySide,
  spanOn,
  timeAt,
  wearBlocks,
} from "./layout";

const SATURDAY = "2027-01-02";
const SUNDAY = "2027-01-03";
const MONDAY = "2027-01-04";

let count = 0;
function plan(fields: Partial<Activity>): Activity {
  count += 1;
  return {
    id: `plan-${count}`,
    space_id: "space",
    trip_id: "trip",
    title: "Plan",
    category: "activity",
    status: "planned",
    day: SATURDAY,
    start_time: null,
    end_time: null,
    end_day: null,
    location: null,
    url: null,
    phone: null,
    confirmation: null,
    cost: null,
    notes: null,
    lat: null,
    lon: null,
    located_as: null,
    travel_mode: null,
    travel_minutes: null,
    leave_at: null,
    entry: null,
    entry_ready: false,
    created_at: `2026-12-28T00:00:${String(count).padStart(2, "0")}Z`,
    ...fields,
  };
}

const stay = (fields: Partial<Activity> = {}) =>
  plan({
    title: "Field Guide Lodge",
    category: "lodging",
    day: SATURDAY,
    start_time: "15:00:00",
    end_day: MONDAY,
    end_time: "11:00:00",
    ...fields,
  });

describe("which days a view shows", () => {
  const trip = [SATURDAY, SUNDAY, MONDAY];

  it("shows one, three or seven days from the first", () => {
    expect(daysShown("day", SUNDAY, trip)).toEqual([SUNDAY]);
    expect(daysShown("3days", SATURDAY, trip)).toEqual(trip);
    expect(daysShown("week", SATURDAY, trip)).toHaveLength(7);
  });

  it("runs a week past the end of the trip and the month", () => {
    const week = daysShown("week", "2027-01-29", trip);
    expect(week[0]).toBe("2027-01-29");
    expect(week[6]).toBe("2027-02-04");
  });

  it("shows the whole trip whatever day it was asked from", () => {
    expect(daysShown("trip", MONDAY, trip)).toEqual(trip);
  });

  it("knows a view by its name in the address", () => {
    expect(isView("week")).toBe(true);
    expect(isView("month")).toBe(false);
    expect(isView(undefined)).toBe(false);
  });
});

describe("where a plan sits on a day's hours", () => {
  it("reads a time as minutes after midnight", () => {
    expect(minutesOf("14:30:00")).toBe(870);
    expect(minutesOf("00:00")).toBe(0);
  });

  it("has no place without a time, or on another day", () => {
    expect(spanOn(plan({}), SATURDAY)).toBeNull();
    expect(spanOn(plan({ start_time: "09:00:00" }), SUNDAY)).toBeNull();
  });

  it("runs from its start to its end", () => {
    const skiing = plan({ start_time: "09:00:00", end_time: "12:30:00" });
    expect(spanOn(skiing, SATURDAY)).toEqual({ start: 540, end: 750 });
  });

  it("is an hour long when no end is given", () => {
    const lunch = plan({ start_time: "12:00:00" });
    expect(spanOn(lunch, SATURDAY)).toEqual({ start: 720, end: 780 });
  });

  it("is never too short to read or tap", () => {
    const toast = plan({ start_time: "19:00:00", end_time: "19:05:00" });
    expect(spanOn(toast, SATURDAY)).toEqual({ start: 1140, end: 1155 });
    const moment = plan({ start_time: "19:00:00", end_time: "19:00:00" });
    expect(spanOn(moment, SATURDAY)).toEqual({ start: 1140, end: 1155 });
  });

  it("stops at midnight when it ends the next morning", () => {
    const show = plan({ start_time: "22:30:00", end_time: "01:00:00" });
    expect(spanOn(show, SATURDAY)).toEqual({ start: 1350, end: 1440 });
    const late = plan({ start_time: "23:30:00" });
    expect(spanOn(late, SATURDAY)).toEqual({ start: 1410, end: 1440 });
  });

  it("draws a stay as checking in and, days later, checking out", () => {
    const lodge = stay();
    expect(spanOn(lodge, SATURDAY)).toEqual({ start: 900, end: 920 });
    expect(spanOn(lodge, SUNDAY)).toBeNull();
    expect(spanOn(lodge, MONDAY)).toEqual({ start: 660, end: 680 });
  });

  it("leaves a check-out with no time off the hours", () => {
    expect(spanOn(stay({ end_time: null }), MONDAY)).toBeNull();
  });
});

describe("a moment, drawn as a line and not a block", () => {
  const at7 = { category: "downtime" as const, start_time: "07:00:00" };

  it("is getting up, lights out or getting ready with no end time", () => {
    expect(isMoment(plan({ ...at7, title: "Wake up" }))).toBe(true);
    expect(isMoment(plan({ ...at7, title: "Lights out" }))).toBe(true);
    expect(isMoment(plan({ ...at7, title: "Get ready" }))).toBe(true);
    expect(isMoment(stay())).toBe(true);
  });

  it("takes a sliver of the hour, not the whole of it", () => {
    const wake = plan({ ...at7, title: "Wake up" });
    expect(spanOn(wake, SATURDAY)).toEqual({ start: 420, end: 440 });
    expect(layOutDay(SATURDAY, [wake]).timed[0].moment).toBe(true);
  });

  it("is a block again once it is given an end time", () => {
    const ready = plan({ ...at7, title: "Get ready", end_time: "07:45:00" });
    expect(isMoment(ready)).toBe(false);
    expect(spanOn(ready, SATURDAY)).toEqual({ start: 420, end: 465 });
  });

  it("is never an ordinary plan, a meal or a journey", () => {
    expect(isMoment(plan({ title: "Skiing", start_time: "09:00:00" }))).toBe(
      false,
    );
    expect(
      isMoment(
        plan({ title: "Dinner", category: "food", start_time: "19:00:00" }),
      ),
    ).toBe(false);
    expect(
      isMoment(
        plan({ title: "Train", category: "travel", start_time: "08:15:00" }),
      ),
    ).toBe(false);
  });
});

describe("plans that overlap", () => {
  const block = (name: string, start: number, end: number) => ({
    name,
    start,
    end,
  });
  const placedAs = (blocks: ReturnType<typeof block>[]) =>
    Object.fromEntries(
      sideBySide(blocks).map((placed) => [
        placed.name,
        `${placed.column + 1} of ${placed.columns}`,
      ]),
    );

  it("keeps the full width when nothing overlaps", () => {
    expect(placedAs([block("a", 540, 600), block("b", 600, 660)])).toEqual({
      a: "1 of 1",
      b: "1 of 1",
    });
  });

  it("sets two at the same time side by side", () => {
    expect(placedAs([block("a", 540, 660), block("b", 600, 720)])).toEqual({
      a: "1 of 2",
      b: "2 of 2",
    });
  });

  it("reuses a column once the plan in it has ended", () => {
    expect(
      placedAs([
        block("a", 540, 660),
        block("b", 600, 720),
        block("c", 660, 780),
      ]),
    ).toEqual({ a: "1 of 2", b: "2 of 2", c: "1 of 2" });
  });

  it("splits only the part of the day that is crowded", () => {
    expect(
      placedAs([
        block("a", 540, 600),
        block("b", 540, 600),
        block("c", 540, 600),
        block("later", 900, 960),
      ]),
    ).toEqual({ a: "1 of 3", b: "2 of 3", c: "3 of 3", later: "1 of 1" });
  });
});

describe("plans at the same time in a narrow column", () => {
  const STRIP = 40;
  const at = (start: number, end: number, moment = false) => ({
    start,
    end,
    moment,
  });
  const piled = (...blocks: ReturnType<typeof at>[]) =>
    pile(sideBySide(blocks), STRIP);

  it("leaves plans that do not overlap at their own hours", () => {
    const day = piled(at(540, 600), at(600, 615), at(615, 700));
    expect(day.map(({ top, foot }) => [top, foot])).toEqual([
      [540, 600],
      [600, 615],
      [615, 700],
    ]);
    expect(day.every(({ splitsAt }) => splitsAt === 1)).toBe(true);
  });

  it("lays lunch over a long day of skiing at its own hour", () => {
    const [skiing, lunch] = piled(at(540, 960), at(720, 780));
    expect([skiing.top, skiing.foot, skiing.inSight]).toEqual([540, 960, 180]);
    expect([lunch.top, lunch.foot]).toEqual([720, 780]);
    expect(lunch.splitsAt).toBe(2);
  });

  it("slides the second of two at the same hour down by one name", () => {
    const [first, second] = piled(at(600, 660), at(600, 660));
    expect([first.top, first.inSight]).toEqual([600, STRIP]);
    expect([second.top, second.foot]).toEqual([640, 680]);
  });

  it("pushes on what follows, and only as far as it must", () => {
    const [, , after, later] = piled(
      at(600, 660),
      at(600, 660),
      at(660, 720),
      at(780, 800),
    );
    expect([after.top, after.splitsAt]).toEqual([680, 2]);
    expect([later.top, later.splitsAt]).toEqual([780, 1]);
  });

  it("folds away the fourth and fifth at the same hour", () => {
    const day = piled(...Array.from({ length: 5 }, () => at(600, 660)));
    expect(day.map(({ folded }) => folded)).toEqual([
      false,
      false,
      false,
      true,
      true,
    ]);
    const folds = foldsOf(day);
    expect(folds).toHaveLength(1);
    expect(folds[0].under).toBe(day[2]);
    expect(folds[0].blocks).toEqual([day[3], day[4]]);
  });

  it("has nothing to do on an empty day", () => {
    expect(pile([], STRIP)).toEqual([]);
    expect(foldsOf([])).toEqual([]);
  });
});

describe("one day of the calendar", () => {
  it("sorts plans into timed and any time, and drops skipped ones", () => {
    const skiing = plan({ title: "Skiing", start_time: "09:00:00" });
    const maybe = plan({
      title: "Sleigh ride",
      status: "idea",
      start_time: "16:00:00",
    });
    const sometime = plan({ title: "Buy maple syrup" });
    const skipped = plan({
      title: "Snowshoeing",
      status: "skipped",
      start_time: "10:00:00",
    });
    const tomorrow = plan({ title: "Brunch", day: SUNDAY });

    const day = layOutDay(SATURDAY, [
      sometime,
      skipped,
      maybe,
      tomorrow,
      skiing,
    ]);

    expect(day.timed.map((block) => block.activity.title)).toEqual(["Skiing"]);
    expect(day.anyTime.map((activity) => activity.title).sort()).toEqual([
      "Buy maple syrup",
      "Sleigh ride",
    ]);
  });

  it("shows a stay checking in, each night, and checking out", () => {
    const lodge = stay();
    const first = layOutDay(SATURDAY, [lodge]);
    const middle = layOutDay(SUNDAY, [lodge]);
    const last = layOutDay(MONDAY, [lodge]);

    expect(first.timed).toHaveLength(1);
    expect(first.timed[0].leaving).toBe(false);
    expect(first.staying).toEqual([lodge]);

    expect(middle.timed).toHaveLength(0);
    expect(middle.staying).toEqual([lodge]);

    expect(last.timed[0].leaving).toBe(true);
    expect(last.timed[0].key).toBe(`${lodge.id}:out`);
    expect(last.staying).toEqual([]);
  });

  it("marks when to set off, only when that is before the plan", () => {
    const dinner = plan({ start_time: "19:00:00" });
    const leaveAt = (time: string | null) =>
      layOutDay(SATURDAY, [dinner], () => time).timed[0].leaveAt;

    expect(leaveAt("18:20:00")).toBe(1100);
    expect(leaveAt("19:00:00")).toBeNull();
    expect(leaveAt(null)).toBeNull();
  });

  it("never draws setting off for a check-out", () => {
    const last = layOutDay(MONDAY, [stay()], () => "10:00:00");
    expect(last.timed[0].leaveAt).toBeNull();
  });
});

describe("what is worn through a day", () => {
  const skiing = plan({ start_time: "09:00:00", end_time: "12:00:00" });
  const lunch = plan({ start_time: "12:30:00", end_time: "13:30:00" });
  const apres = plan({ start_time: "15:00:00", end_time: "16:00:00" });
  const dinner = plan({ start_time: "19:00:00", end_time: "21:00:00" });
  const plans = layOutDay(SATURDAY, [skiing, lunch, apres, dinner]).timed;

  const worn = (byPlan: Record<string, string[]>) =>
    wearBlocks(plans, (id) => byPlan[id] ?? []).map((block) => ({
      outfit: block.outfitId,
      start: block.start,
      end: block.end,
      plans: block.planIds.length,
    }));

  it("is empty when nothing is chosen", () => {
    expect(worn({})).toEqual([]);
  });

  it("keeps one look on through the plans that follow each other", () => {
    expect(worn({ [skiing.id]: ["ski"], [lunch.id]: ["ski"] })).toEqual([
      { outfit: "ski", start: 540, end: 810, plans: 2 },
    ]);
  });

  it("carries a look across a plan with nothing chosen", () => {
    expect(worn({ [skiing.id]: ["ski"], [apres.id]: ["ski"] })).toEqual([
      { outfit: "ski", start: 540, end: 960, plans: 2 },
    ]);
  });

  it("ends a look when the next plan is dressed differently", () => {
    expect(worn({ [skiing.id]: ["ski"], [dinner.id]: ["dress"] })).toEqual([
      { outfit: "ski", start: 540, end: 720, plans: 1 },
      { outfit: "dress", start: 1140, end: 1260, plans: 1 },
    ]);
  });

  it("starts a look again after a change in between", () => {
    const blocks = wearBlocks(plans, (id) =>
      id === lunch.id ? ["lunch"] : id === dinner.id ? [] : ["ski"],
    );
    expect(blocks.map((block) => block.outfitId)).toEqual([
      "ski",
      "lunch",
      "ski",
    ]);
    expect(new Set(blocks.map((block) => block.key)).size).toBe(3);
  });

  it("sets two looks for the same plan side by side", () => {
    const blocks = wearBlocks(plans, (id) =>
      id === dinner.id ? ["dress", "coat"] : [],
    );
    expect(blocks.map((block) => block.columns)).toEqual([2, 2]);
  });

  it("chooses nothing for checking out", () => {
    const last = layOutDay(MONDAY, [stay()]).timed;
    expect(wearBlocks(last, () => ["travel"])).toEqual([]);
  });
});

describe("the hours on the grid", () => {
  it("covers an ordinary day when little is planned", () => {
    expect(hoursShown([])).toEqual({ from: 8, to: 21 });
    expect(hoursShown([{ start: 720, end: 780 }])).toEqual({ from: 8, to: 21 });
  });

  it("stretches for an early train and a late night", () => {
    expect(hoursShown([{ start: 330, end: 390 }]).from).toBe(4);
    expect(hoursShown([{ start: 1350, end: 1440 }]).to).toBe(24);
    expect(hoursShown([{ start: 0, end: 60 }]).from).toBe(0);
  });

  it("labels hours the way a clock reads", () => {
    expect([0, 9, 12, 13, 24].map(hourLabel)).toEqual([
      "12 AM",
      "9 AM",
      "12 PM",
      "1 PM",
      "12 AM",
    ]);
  });

  it("reads the half hour at a point down the column", () => {
    expect(timeAt(0, 8, 21)).toBe("08:00");
    expect(timeAt(0.5, 8, 20)).toBe("14:00");
    expect(timeAt(0.55, 8, 20)).toBe("14:30");
  });

  it("stays on the grid at its very edges", () => {
    expect(timeAt(-0.01, 8, 21)).toBe("08:00");
    expect(timeAt(1, 8, 24)).toBe("23:30");
  });

  it("knows whether a moment falls inside a stretch", () => {
    const morning = [{ start: 540, end: 720 }];
    expect(covered({ start: 600, end: 660 }, morning)).toBe(true);
    expect(covered({ start: 720, end: 780 }, morning)).toBe(false);
  });
});
