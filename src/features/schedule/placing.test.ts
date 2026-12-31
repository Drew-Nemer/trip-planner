import { describe, expect, it } from "vitest";
import type { CalendarPlan } from "./calendar-plan";
import { apart, opensAt, placeDay } from "./placing";
import { planOf } from "./plan-for-tests";

const SCALE = { hour: 40, least: 32, line: 24, figure: 60 };
const place = (plans: CalendarPlan[], from = 8 * 60) =>
  placeDay({ plans, stands: [] }, SCALE, from);

describe("apart", () => {
  it("leaves alone what does not touch", () => {
    const wishes = [0, 50].map((top) => ({ top, needs: 40, weight: 1 }));
    expect(apart(wishes, 2)).toEqual([0, 50]);
  });

  it("shares the push, and never starts above the top", () => {
    const wishes = [100, 110].map((top) => ({ top, needs: 40, weight: 1 }));
    const [first, second] = apart(wishes, 2);
    expect(second - first).toBe(42);
    expect(first).toBeLessThan(100);
    expect(apart([{ top: -20, needs: 40, weight: 1 }], 2)).toEqual([0]);
  });
});

describe("placeDay", () => {
  it("puts a plan at its hour, as tall as it is long", () => {
    const { plans } = place([planOf("ski", [10, 13])]);
    expect(plans[0]).toMatchObject({ top: 80, height: 118, half: null });
  });

  it("gives a short plan the room its name needs", () => {
    const { plans } = place([planOf("call", [10, 10.25])]);
    expect(plans[0].height).toBe(32);
  });

  it("puts two plans at one time side by side", () => {
    const { plans, folded } = place([
      planOf("kayaks", [14, 17]),
      planOf("shops", [15, 16]),
    ]);
    expect(plans.map(({ half }) => half)).toEqual([0, 1]);
    expect(folded).toEqual([]);
  });

  it("folds the third behind one button, a maybe first", () => {
    const { plans, folded } = place([
      planOf("maybe", [14, 17], { status: "idea" }),
      planOf("kayaks", [14, 17]),
      planOf("shops", [14, 17]),
    ]);
    expect(plans.map(({ plan }) => plan.key).sort()).toEqual([
      "kayaks",
      "shops",
    ]);
    expect(folded[0].plans.map(({ key }) => key)).toEqual(["maybe"]);
  });

  it("never folds away the plan that is being carried", () => {
    const three = ["kayaks", "shops", "held"].map((key) =>
      planOf(key, [14, 17]),
    );
    const { plans, folded } = placeDay(
      { plans: three, stands: [] },
      SCALE,
      8 * 60,
      "held",
    );
    expect(plans.map(({ plan }) => plan.key)).toContain("held");
    expect(folded[0].plans.map(({ key }) => key)).toEqual(["shops"]);
  });

  it("does not let an end nobody stated run into the next plan", () => {
    const { plans } = place([
      planOf("coffee", [9, 10], { hasEnd: false }),
      planOf("walk", [9.75, 11]),
    ]);
    expect(plans.map(({ half }) => half)).toEqual([null, null]);
  });

  it("draws a moment as a line that no plan covers", () => {
    const { plans, lines } = place([
      planOf("check out", [11, 11], { isMoment: true }),
      planOf("lunch", [11, 12]),
    ]);
    expect(lines[0].top + SCALE.line).toBeLessThanOrEqual(plans[0].top);
  });

  it("keeps what has no hour out of the day", () => {
    const { plans, anyTime } = place([planOf("spa", null)]);
    expect(plans).toEqual([]);
    expect(anyTime.map(({ key }) => key)).toEqual(["spa"]);
  });

  it("knows where a head reaches over the plan above", () => {
    const { plans } = place([
      planOf("coffee", [10, 11]),
      planOf("dinner", [11, 11.75], { changes: ["look"] }),
    ]);
    expect(plans.map(({ isShaded }) => isShaded)).toEqual([true, false]);
  });

  it("knows where a head reaches over the line above", () => {
    const shaded = (changes: string[]) =>
      place([
        planOf("check out", [11, 11], { isMoment: true }),
        planOf("lunch", [11.5, 12.25], { changes }),
      ]).lines.map(({ isShaded }) => isShaded);
    expect(shaded(["look"])).toEqual([true]);
    expect(shaded([])).toEqual([false]);
  });

  it("draws someone smaller who stands right under someone else", () => {
    const { plans } = place([
      planOf("skating", [11, 12], { changes: ["one"] }),
      planOf("lunch", [12.25, 13], { changes: ["two"] }),
      planOf("show", [19, 21], { changes: ["three"] }),
    ]);
    const foot = ({ top, height }: { top: number; height: number }) =>
      top + height;
    expect(plans.map(({ headroom }) => headroom)).toEqual([
      SCALE.figure,
      foot(plans[1]) - foot(plans[0]),
      SCALE.figure,
    ]);
    expect(plans[0].isShaded).toBe(false);
  });

  it("lets a head on the left half shade nothing on the right", () => {
    const { plans } = place([
      planOf("kayaks", [14, 17], { changes: ["look"] }),
      planOf("shops", [14, 16.5]),
    ]);
    expect(plans.map(({ isShaded }) => isShaded)).toEqual([false, false]);
  });
});

describe("where the calendar opens", () => {
  // Eleven hours fit between the days' names and the menu.
  const box = { strip: 36, room: 440, least: 32, named: 70, now: null };
  const dinner = place([planOf("dinner", [20, 22])]);
  const drink = place([planOf("drink", [20, 21])]);
  const skating = place([planOf("skating", [14, 16])]);
  const breakfast = place([planOf("breakfast", [8, 9])]);
  const morning = place([planOf("walk", null, { place: 9 * 60 })]);
  const anyTime = place([planOf("museum", null)]);

  it("goes down as far as an evening's only plan needs", () => {
    // 8 PM is 480 down, below the strip of 36.
    expect(opensAt(0, [dinner, skating], box)).toBe(516 + 70 + 14 - 440);
  });

  it("needs no more than all of a short plan", () => {
    const [{ height }] = drink.plans;
    expect(height).toBeLessThan(box.named);
    expect(opensAt(0, [drink], box)).toBe(516 + height + 14 - 440);
    // Of two that begin together, the longer one says how far.
    const both = place([
      planOf("drink", [20, 21]),
      planOf("concert", [20, 23]),
    ]);
    expect(opensAt(0, [both], box)).toBe(516 + 70 + 14 - 440);
  });

  it("shows some of a name where another day leaves no room for all of it", () => {
    // The walk at 11 AM is 156 down and keeps 14 above it.
    const late = place([planOf("walk", [11, 12])]);
    expect(opensAt(0, [dinner, late], box)).toBe(156 - 14);
    // With no room for its picture and its hour either, it stays.
    expect(opensAt(0, [dinner, late], { ...box, room: 410 })).toBe(0);
  });

  it("stays when every day has something in sight", () => {
    expect(opensAt(0, [breakfast, skating], box)).toBe(0);
    const full = place([
      planOf("breakfast", [8, 9]),
      planOf("dinner", [20, 22]),
    ]);
    expect(opensAt(0, [full, skating], box)).toBe(0);
    expect(opensAt(0, [], box)).toBe(0);
  });

  it("never hides what another day begins with", () => {
    expect(opensAt(0, [dinner, breakfast], box)).toBe(0);
    expect(opensAt(0, [dinner, morning], box)).toBe(0);
    expect(opensAt(0, [dinner, morning], { ...box, room: 510 })).toBe(62);
    expect(opensAt(0, [dinner, anyTime], box)).toBe(0);
  });

  it("keeps the present hour in sight, and what it opened on before", () => {
    expect(opensAt(0, [dinner], { ...box, now: 36 + 60 })).toBe(0);
    expect(opensAt(0, [dinner], { ...box, now: 36 + 200 })).toBe(160);
    expect(opensAt(200, [dinner, skating], box)).toBe(200);
  });

  it("leaves the strip above the hours whole, or rolls it away", () => {
    expect(opensAt(0, [dinner], { ...box, room: 580 })).toBe(36);
  });
});
