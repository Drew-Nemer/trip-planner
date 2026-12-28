import { describe, expect, it } from "vitest";
import {
  assignLanes,
  type DayListPlan,
  dayList,
  dayTotals,
  dayTotalsLine,
  earlierCount,
  type GapRow,
  gapHeight,
  gapWords,
  mergeSpans,
  type OverlapRow,
  overlapWords,
} from "./day-list";

let made = 0;
function plan(fields: Partial<DayListPlan> & { title: string }): DayListPlan {
  made += 1;
  return {
    id: `plan-${made}`,
    category: "activity",
    status: "planned",
    start_time: null,
    end_time: null,
    travel_minutes: null,
    leave_at: null,
    ...fields,
  };
}

const shape = (plans: DayListPlan[]) =>
  dayList(plans).rows.map((row) =>
    row.type === "plan" ? row.plan.title : `${row.type} ${row.minutes}`,
  );

const gaps = (plans: DayListPlan[]) =>
  dayList(plans).rows.filter((row): row is GapRow => row.type === "gap");

describe("dayList", () => {
  it("puts the free time between two plans as its own row", () => {
    expect(
      shape([
        plan({
          title: "Dinner",
          category: "food",
          start_time: "18:30",
          end_time: "20:00",
        }),
        plan({ title: "Skiing", start_time: "09:00", end_time: "16:00" }),
      ]),
    ).toEqual(["Skiing", "gap 150", "Dinner"]);
  });

  it("leaves out a gap too short to matter, and plans that touch", () => {
    expect(
      shape([
        plan({
          title: "Breakfast",
          category: "food",
          start_time: "08:00",
          end_time: "08:45",
        }),
        plan({
          title: "Get ready",
          category: "downtime",
          start_time: "08:45",
          end_time: "09:26",
        }),
        plan({
          title: "Drive",
          category: "travel",
          start_time: "09:30",
          end_time: "10:00",
        }),
      ]),
    ).toEqual(["Breakfast", "Get ready", "Drive"]);
  });

  it("says by how much two plans clash, and which two", () => {
    const skiing = plan({
      title: "Skiing",
      start_time: "13:00",
      end_time: "17:30",
    });
    const dinner = plan({
      title: "Early dinner",
      category: "food",
      start_time: "17:00",
      end_time: "18:00",
    });
    const { rows } = dayList([skiing, dinner]);
    expect(shape([skiing, dinner])).toEqual([
      "Skiing",
      "overlap 30",
      "Early dinner",
    ]);
    const overlap = rows.find(
      (row): row is OverlapRow => row.type === "overlap",
    );
    expect(overlap?.planIds).toEqual([skiing.id, dinner.id]);
    expect(overlap && overlapWords(overlap)).toBe("Overlaps by 30 min");
  });

  it("measures the next gap from the plan that ends last, not the one that started last", () => {
    expect(
      shape([
        plan({ title: "Spa day", start_time: "10:00", end_time: "16:00" }),
        plan({
          title: "Lunch",
          category: "food",
          start_time: "12:00",
          end_time: "13:00",
        }),
        plan({
          title: "Dinner",
          category: "food",
          start_time: "18:00",
          end_time: "19:30",
        }),
      ]),
    ).toEqual(["Spa day", "overlap 60", "Lunch", "gap 120", "Dinner"]);
  });

  it("never invents a clash from a missing end time", () => {
    const rows = gaps([
      plan({ title: "Lunch", category: "food", start_time: "12:00" }),
      plan({ title: "Sledding", start_time: "12:45" }),
      plan({ title: "Dinner", category: "food", start_time: "18:00" }),
    ]);
    expect(rows.map((row) => [row.minutes, row.known])).toEqual([[225, false]]);
    expect(gapWords(rows[0])).toBe("About 3 hr 45 min free");
  });

  it("treats a check-in as a moment", () => {
    expect(
      shape([
        plan({
          title: "Check in at the lodge",
          category: "lodging",
          start_time: "15:00",
          end_time: "11:00",
        }),
        plan({
          title: "Dinner",
          category: "food",
          start_time: "18:00",
          end_time: "19:00",
        }),
      ]),
    ).toEqual(["Check in at the lodge", "gap 180", "Dinner"]);
  });

  it("lets a plan that runs past midnight fill the evening", () => {
    const { rows } = dayList([
      plan({
        title: "New Year's party",
        start_time: "21:00",
        end_time: "01:00",
      }),
    ]);
    expect(rows[0]).toMatchObject({
      startMin: 1260,
      endMin: 1440,
      endKnown: true,
    });
  });

  it("sets ideas, skipped plans and plans with no time aside", () => {
    const list = dayList([
      plan({ title: "Maybe a spa", status: "idea", start_time: "10:00" }),
      plan({ title: "Cancelled tour", status: "skipped", start_time: "11:00" }),
      plan({ title: "Buy maple syrup" }),
      plan({ title: "Skiing", start_time: "09:00", end_time: "12:00" }),
    ]);
    expect(list.rows.map((row) => row.type)).toEqual(["plan"]);
    expect(list.anytime.map((item) => item.title)).toEqual(["Buy maple syrup"]);
    expect(list.maybes.map((item) => item.title)).toEqual(["Maybe a spa"]);
  });

  it("puts the journey and the leave-by on the gap before a plan", () => {
    const [gap] = gaps([
      plan({ title: "Skiing", start_time: "09:00", end_time: "16:00" }),
      plan({
        title: "Dinner",
        category: "food",
        start_time: "18:00",
        end_time: "19:30",
        travel_minutes: 25,
      }),
    ]);
    expect(gap).toMatchObject({
      minutes: 120,
      travelMinutes: 25,
      leaveByMin: 1055,
      tight: false,
    });
    expect(gapWords(gap)).toBe(
      "2 hr free · leave by 5:35 PM, 25 min of travel",
    );
  });

  it("uses a leave-by the traveller locked in over the worked-out one", () => {
    const [gap] = gaps([
      plan({ title: "Skiing", start_time: "09:00", end_time: "16:00" }),
      plan({
        title: "Dinner",
        category: "food",
        start_time: "18:00",
        travel_minutes: 25,
        leave_at: "17:15",
      }),
    ]);
    expect(gapWords(gap)).toBe(
      "2 hr free · leave by 5:15 PM, 25 min of travel",
    );
  });

  it("flags a gap shorter than the journey it has to hold", () => {
    const [gap] = gaps([
      plan({ title: "Skiing", start_time: "13:00", end_time: "17:00" }),
      plan({
        title: "Dinner",
        category: "food",
        start_time: "17:15",
        end_time: "18:30",
        travel_minutes: 25,
      }),
    ]);
    expect(gap.tight).toBe(true);
    expect(gapWords(gap)).toBe(
      "15 min between them, and leave by 4:50 PM, 25 min of travel",
    );
  });

  it("gives overlapping plans their own columns", () => {
    const { rows } = dayList([
      plan({ title: "Spa day", start_time: "10:00", end_time: "16:00" }),
      plan({
        title: "Lunch",
        category: "food",
        start_time: "12:00",
        end_time: "13:00",
      }),
      plan({
        title: "Dinner",
        category: "food",
        start_time: "18:00",
        end_time: "19:30",
      }),
    ]);
    const lanes = rows.flatMap((row) =>
      row.type === "plan" ? [[row.plan.title, row.lane, row.laneCount]] : [],
    );
    expect(lanes).toEqual([
      ["Spa day", 0, 2],
      ["Lunch", 1, 2],
      ["Dinner", 0, 1],
    ]);
  });
});

describe("gapHeight", () => {
  it("steps up with the length of the gap", () => {
    expect([10, 20, 45, 90, 180, 300].map(gapHeight)).toEqual([
      12, 20, 32, 48, 64, 80,
    ]);
  });

  it("goes with a dashed line from half an hour up", () => {
    const rows = gaps([
      plan({ title: "A", start_time: "09:00", end_time: "09:30" }),
      plan({ title: "B", start_time: "09:50", end_time: "10:00" }),
      plan({ title: "C", start_time: "10:30", end_time: "11:00" }),
    ]);
    expect(rows.map((row) => row.dashed)).toEqual([false, true]);
  });
});

describe("assignLanes", () => {
  it("shares a column between spans that only touch", () => {
    expect(
      assignLanes([
        { startMin: 540, endMin: 600 },
        { startMin: 600, endMin: 660 },
      ]).map((span) => [span.lane, span.laneCount]),
    ).toEqual([
      [0, 1],
      [0, 1],
    ]);
  });

  it("reuses a column once it frees up inside a pile-up", () => {
    expect(
      assignLanes([
        { startMin: 540, endMin: 720 },
        { startMin: 560, endMin: 600 },
        { startMin: 610, endMin: 700 },
      ]).map((span) => [span.lane, span.laneCount]),
    ).toEqual([
      [0, 2],
      [1, 2],
      [1, 2],
    ]);
  });

  it("gives a moment the full width without joining a pile-up", () => {
    expect(
      assignLanes([
        { startMin: 540, endMin: 720 },
        { startMin: 600, endMin: 600 },
        { startMin: 620, endMin: 700 },
      ]).map((span) => [span.lane, span.laneCount]),
    ).toEqual([
      [0, 2],
      [0, 1],
      [1, 2],
    ]);
  });
});

describe("mergeSpans", () => {
  it("joins stretches that touch or overlap and keeps the rest apart", () => {
    expect(
      mergeSpans([
        { startMin: 600, endMin: 660 },
        { startMin: 540, endMin: 600 },
        { startMin: 630, endMin: 700 },
        { startMin: 900, endMin: 960 },
      ]),
    ).toEqual([
      { startMin: 540, endMin: 700 },
      { startMin: 900, endMin: 960 },
    ]);
  });
});

describe("dayTotals", () => {
  const day = [
    plan({ title: "Skiing", start_time: "09:00", end_time: "16:00" }),
    plan({
      title: "Lunch on the hill",
      category: "food",
      start_time: "12:00",
      end_time: "13:00",
    }),
    plan({
      title: "Dinner",
      category: "food",
      start_time: "18:00",
      end_time: "20:00",
    }),
  ];

  it("counts overlapping time once and the free time between plans", () => {
    const totals = dayTotals(dayList(day).rows);
    expect(totals).toEqual({
      plans: 3,
      firstMin: 540,
      lastMin: 1200,
      busy: 540,
      free: 120,
    });
    expect(dayTotalsLine(totals)).toBe(
      "3 plans, 9 AM to 8 PM, 2 hr free between them.",
    );
  });

  it("is plain about a day with no times, and a day with one moment", () => {
    expect(
      dayTotalsLine(dayTotals(dayList([plan({ title: "Wander" })]).rows)),
    ).toBe("Nothing has a time yet.");
    const checkIn = [
      plan({ title: "Check in", category: "lodging", start_time: "15:00" }),
    ];
    expect(dayTotalsLine(dayTotals(dayList(checkIn).rows))).toBe(
      "1 plan, at 3 PM.",
    );
  });

  it("counts what is already over, for the fold above now", () => {
    const { rows } = dayList(day);
    expect(earlierCount(rows, 8 * 60)).toBe(0);
    expect(earlierCount(rows, 14 * 60)).toBe(1);
    expect(earlierCount(rows, 17 * 60)).toBe(2);
    expect(earlierCount(rows, 21 * 60)).toBe(3);
  });
});
