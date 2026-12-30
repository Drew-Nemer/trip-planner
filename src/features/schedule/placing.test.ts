import { describe, expect, it } from "vitest";
import type { CalendarPlan } from "./calendar-plan";
import { apart, placeDay } from "./placing";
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
