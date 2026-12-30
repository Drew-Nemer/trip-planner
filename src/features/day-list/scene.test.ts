import { describe, expect, it } from "vitest";
import {
  type BarRow,
  type LineRow,
  laySky,
  type OpenRow,
  offeredAt,
  openHeight,
  type SceneRow,
  saysFree,
  sheetRows,
  withDraft,
  withEnds,
  withLine,
  withNow,
  withPlaced,
} from "./scene";

const sun = { rise: 448, set: 984 };
const at = (clock: string) =>
  Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
const bar = (key: string, from: string | null, until?: string): BarRow => ({
  key,
  type: "bar",
  at: from === null ? null : at(from),
  until: until ? at(until) : null,
  standing: 0,
  maybe: false,
  part: null,
  partUntil: null,
  moves: true,
  overAt: null,
  done: false,
});
/** A plan with no hour, for a part of the day that ends then. */
const loose = (key: string, until: string): BarRow => ({
  ...bar(key, null),
  partUntil: at(until),
});
const line = (key: string, when: string): LineRow => ({
  key,
  type: "line",
  at: at(when),
});
const open = (key: string, from: string, until: string | null): OpenRow => ({
  key,
  type: "open",
  at: at(from),
  until: until === null ? null : at(until),
  known: true,
  waiting: false,
  first: false,
});
const keys = (rows: SceneRow[]) => rows.map((row) => row.key);

const saturday: SceneRow[] = [
  line("up", "07:15"),
  bar("breakfast", "08:00", "09:00"),
  line("leave", "09:10"),
  bar("ski", "09:30", "12:30"),
  bar("lunch", "13:00", "14:00"),
  open("free", "14:00", "18:30"),
  line("ready", "18:30"),
  bar("dinner", "19:30", "21:30"),
];

describe("the hour a plan in free time is offered", () => {
  const morning = { ...open("morning", "06:28", "11:00"), first: true };

  it("is not first light, on a free morning or a free day", () => {
    expect(offeredAt(morning)).toBe(at("08:00"));
    expect(offeredAt({ ...morning, until: null })).toBe(at("08:00"));
  });

  it("is when the free time begins, once the day is under way", () => {
    expect(offeredAt(open("free", "07:30", "11:00"))).toBe(at("07:30"));
    expect(offeredAt({ ...morning, at: at("09:20") })).toBe(at("09:20"));
  });

  it("stays inside a morning that is over by then", () => {
    expect(offeredAt({ ...morning, until: at("07:45") })).toBe(morning.at);
  });
});

describe("the ends of a day", () => {
  it("offers a whole empty day", () => {
    const [only] = withEnds([], sun);
    expect(only).toMatchObject({ type: "open", until: null, first: true });
  });

  it("calls a morning free only when the first plan is late", () => {
    expect(keys(withEnds([bar("lunch", "12:30", "13:30")], sun))[0]).toBe(
      "morning",
    );
    expect(keys(withEnds(saturday, sun, { last: at("21:30") }))).toEqual(
      keys(saturday),
    );
  });

  it("offers the rest of the day, but not on the way home", () => {
    const rows = [bar("ski", "09:30", "15:00")];
    expect(keys(withEnds(rows, sun, { last: at("15:00") }))).toEqual([
      "ski",
      "rest",
    ]);
    expect(
      keys(withEnds(rows, sun, { last: at("15:00"), leaving: true })),
    ).toEqual(["ski"]);
  });
});

describe("a plan with no hour, only a part of the day", () => {
  const lesson = loose("lesson", "11:30");

  it("has the free time after it, not above it", () => {
    const rows = withEnds([lesson, bar("dinner", "18:30", "22:00")], sun, {
      last: at("22:00"),
    });
    expect(keys(rows)).toEqual(["lesson", "morning", "dinner"]);
    expect(rows[1]).toMatchObject({
      at: at("11:30"),
      until: at("18:30"),
      known: false,
      first: false,
    });
  });

  it("leaves no free time when it runs into the first plan", () => {
    const rows = [loose("museum", "17:30"), bar("dinner", "17:00", "22:00")];
    expect(keys(withEnds(rows, sun, { last: at("22:00") }))).toEqual([
      "museum",
      "dinner",
    ]);
  });

  it("puts off the rest of the day", () => {
    const rows = [bar("lunch", "10:00", "12:00"), loose("museum", "17:30")];
    expect(withEnds(rows, sun, { last: at("12:00") }).at(-1)).toMatchObject({
      key: "rest",
      at: at("17:30"),
      known: false,
    });
    expect(withEnds([lesson], sun).at(-1)).toMatchObject({
      key: "rest",
      at: at("11:30"),
    });
    const late = [bar("lunch", "10:00", "12:00"), loose("jazz", "28:00")];
    expect(keys(withEnds(late, sun, { last: at("12:00") }))).toEqual([
      "lunch",
      "jazz",
    ]);
  });
});

describe("a plan being typed", () => {
  it("cuts free time in two", () => {
    const rows = withDraft(saturday, { at: at("16:00"), until: at("17:00") });
    expect(keys(rows).slice(5, 9)).toEqual([
      "free-before",
      "draft",
      "free-after",
      "ready",
    ]);
    expect(rows[5]).toMatchObject({ at: at("14:00"), until: at("16:00") });
    expect(rows[7]).toMatchObject({ at: at("17:00"), until: at("18:30") });
  });

  it("leaves no empty sky when it fills the gap", () => {
    const rows = withDraft(saturday, { at: at("14:00"), until: at("18:30") });
    expect(keys(rows).slice(4, 7)).toEqual(["lunch", "draft", "ready"]);
  });

  it("goes between two plans, and first or last in the day", () => {
    const where = (when: string) =>
      keys(withDraft(saturday, { at: at(when), until: null })).indexOf("draft");
    expect(where("10:00")).toBe(4);
    expect(where("06:00")).toBe(0);
    expect(where("22:00")).toBe(8);
  });

  it("with no time stands above the free evening", () => {
    const rows = [bar("ski", "09:30", "15:00"), open("rest", "15:00", null)];
    expect(keys(withDraft(rows, { at: null, until: null }))).toEqual([
      "ski",
      "draft",
      "rest",
    ]);
  });
});

describe("the line that marks now", () => {
  it("counts free time from now", () => {
    const rows = withNow(saturday, at("14:40"));
    expect(keys(rows).slice(5, 8)).toEqual([
      "free-before",
      "now",
      "free-after",
    ]);
    expect(rows[6]).toMatchObject({ after: "lunch", left: null });
    expect(rows[7]).toMatchObject({ at: at("14:40"), until: at("18:30") });
  });

  it("says how long is left of the plan under way", () => {
    const rows = withNow(saturday, at("11:00"));
    expect(rows[4]).toMatchObject({ key: "now", left: 90, after: "ski" });
  });

  it("says nothing of the kind while two people are at different things", () => {
    const ski = bar("ski", "09:30", "12:30");
    const rows = withNow([{ ...ski, beside: ski }], at("11:00"));
    expect(rows[1]).toMatchObject({ key: "now", left: null, after: "ski" });
  });

  it("does not draw her twice", () => {
    const dressed = saturday.map((row) =>
      row.key === "ski" ? { ...(row as BarRow), standing: 1 } : row,
    );
    expect(withNow(dressed, at("11:00"))[4]).toMatchObject({ close: true });
    expect(withNow(dressed, at("13:30"))[5]).toMatchObject({ close: false });
  });

  it("stands between plans that only have a part of the day", () => {
    const part = (key: string, stands: string): BarRow => ({
      ...bar(key, null),
      stands: at(stands),
    });
    const rows = [
      { ...line("way", "00:00"), at: null, stands: at("09:00") },
      part("ride", "09:00"),
      part("photos", "15:00"),
      bar("show", "17:00", "18:00"),
      bar("any time", null),
    ];
    const above = (when: string) =>
      keys(withNow(rows, at(when)))[
        keys(withNow(rows, at(when))).indexOf("now") + 1
      ];
    expect(above("07:15")).toBe("way");
    expect(above("09:30")).toBe("photos");
    expect(above("15:05")).toBe("show");
    expect(above("22:15")).toBe("any time");
    // The part of the day ends, but nobody said when the plan does.
    expect(withNow(rows, at("09:30"))[2]).toMatchObject({ left: null });
  });

  it("is there once at any time of day", () => {
    for (let now = 0; now < 24 * 60; now += 7) {
      const rows = withNow(saturday, now);
      expect(rows.filter((row) => row.type === "now")).toHaveLength(1);
    }
  });
});

describe("laying the sky", () => {
  it("runs without a gap from first light into the night", () => {
    const { rows, opens, ends } = laySky(saturday, sun);
    expect(opens).toBe(sun.rise - 60);
    expect(rows[0].from).toBe(at("07:15"));
    for (const [index, row] of rows.entries()) {
      expect(row.to).toBeGreaterThanOrEqual(row.from);
      if (rows[index + 1]) expect(row.to).toBe(rows[index + 1].from);
    }
    expect(ends).toBe(at("21:30"));
  });

  it("never runs backwards when plans overlap", () => {
    const { rows } = laySky(
      [
        bar("spa", "10:00", "13:00"),
        line("leave", "09:40"),
        bar("lunch", "12:00", "13:00"),
      ],
      sun,
    );
    expect(rows.map((row) => row.from)).toEqual([600, 600, 720]);
  });

  it("opens a day that starts in the dark in the dark", () => {
    expect(laySky([line("up", "04:30")], sun).opens).toBe(at("04:10"));
  });

  it("opens on first light, and no earlier, when the morning is free", () => {
    const free = withEnds([bar("lunch", "12:00")], sun);
    expect(laySky(free, sun).opens).toBe(sun.rise - 60);
    expect(laySky(withEnds([], sun), sun).opens).toBe(sun.rise - 60);
  });

  it("gives plans with no time the light they stand in", () => {
    const { rows, ends } = laySky(
      [bar("ski", "09:30", "15:00"), bar("cocoa", null)],
      sun,
    );
    expect(rows[1]).toMatchObject({ from: 570, to: 570 });
    expect(ends).toBe(sun.set + 90);
  });
});

describe("withLine", () => {
  it("goes last, above the plan that comes next", () => {
    const rows = [bar("ski", "09:30", "15:00")];
    expect(keys(withLine(rows, line("leave", "17:35")))).toEqual([
      "ski",
      "leave",
    ]);
  });

  it("goes above another plan that starts later, and ends the free time", () => {
    const rows = withLine(
      [
        bar("pools", "08:00", "09:00"),
        open("free", "09:00", "11:00"),
        bar("massage", "11:00", "12:00"),
      ],
      line("leave", "10:15"),
    );
    expect(keys(rows)).toEqual(["pools", "free", "leave", "massage"]);
    expect(rows[1]).toMatchObject({ until: at("10:15") });
  });
});

describe("open sky", () => {
  it("is taller for longer, up to a point", () => {
    const tall = (from: string, until: string | null) =>
      openHeight(open("x", from, until));
    expect(tall("10:00", "11:00")).toBeLessThan(tall("10:00", "13:00"));
    expect(tall("10:00", "20:00")).toBe(132);
  });

  it("says nothing for less than an hour", () => {
    expect(saysFree(open("x", "10:00", "10:45"))).toBe(false);
    expect(saysFree(open("x", "10:00", "11:00"))).toBe(true);
  });
});

describe("the sheet behind a day's plans", () => {
  const free = open("free", "10:00", "12:00");
  const now = { type: "now" } as const;

  it("reaches from the first plan to the last, with the time between", () => {
    const rows = [free, bar("a", "12:00"), free, now, line("out", "15:00")];
    expect(sheetRows([...rows, free])).toEqual({ first: 1, last: 4 });
  });

  it("leaves out now, before the first plan and after the last", () => {
    expect(sheetRows([now, bar("a", "12:00"), now])).toEqual({
      first: 1,
      last: 1,
    });
  });

  it("is not there on a day with nothing in it", () => {
    expect(sheetRows([free, now])).toBeNull();
  });
});

describe("a plan that was just let go", () => {
  const rows = [bar("plan-a", "09:00"), bar("plan-b", "12:00")];
  const keys = (spot: Parameters<typeof withPlaced>[1]) =>
    withPlaced(rows, spot).map(({ key }) => key);

  it("shows beside the plan it was dropped on", () => {
    expect(keys({ beside: "a", side: "after" })).toEqual([
      "plan-a",
      "draft",
      "plan-b",
    ]);
    expect(keys({ beside: "a", side: "before" })[0]).toBe("draft");
  });

  it("shows at the end when that plan is not there", () => {
    expect(keys({ beside: "gone", side: "after" }).at(-1)).toBe("draft");
  });
});
