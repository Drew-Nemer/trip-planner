import { describe, expect, it } from "vitest";
import { readDraft } from "./draft";
import { inTrip, type OnTrip } from "./in-trip";

const [FRI, SAT] = ["2027-03-05", "2027-03-06"];
const days = [FRI, SAT];
const plan = (
  title: string,
  day: string,
  more: Partial<OnTrip> = {},
): OnTrip => ({ title, day, notes: null, category: "activity", ...more });

const title = (line: string, near: string, plans: OnTrip[]) => {
  const around = { days, near, today: null };
  const alone = readDraft(line, {}, around);
  return readDraft(inTrip(line, alone, plans, days), {}, around).title;
};

describe("a meal whose place was told before it", () => {
  const ready = plan("Getting ready for brunch", FRI, {
    notes: "Put on a hat. Brunch at the Tin Whistle",
  });

  it("is at that place", () => {
    expect(title("Brunch reservation at 11:15", FRI, [ready])).toBe(
      "Brunch at the Tin Whistle",
    );
    expect(
      title("Brunch at 11:15", FRI, [
        plan("Getting ready for brunch at Millie's", FRI),
      ]),
    ).toBe("Brunch at Millie's");
  });

  it("is only itself on another day, for another meal, or once it is there", () => {
    expect(title("Brunch at 11:15", SAT, [ready])).toBe("Brunch");
    expect(title("Lunch at 1", FRI, [ready])).toBe("Lunch");
    expect(title("Brunch at Joe's", FRI, [ready])).toBe("Brunch at Joe's");
    const there = plan("Brunch at the Tin Whistle", FRI);
    expect(title("Brunch at 11:15", FRI, [ready, there])).toBe("Brunch");
    const hour = plan("Getting ready for brunch", FRI, {
      notes: "Brunch at 11",
    });
    expect(title("Brunch", FRI, [hour])).toBe("Brunch");
  });
});

describe("the way to where they sleep", () => {
  const stay = plan("Pine Lodge", FRI, { category: "lodging" });

  it("is the way there on the first day, and the way back after it", () => {
    expect(title("Get to the cabin", FRI, [])).toBe("Travel to the cabin");
    expect(title("Go to the cabin at 5", SAT, [stay])).toBe(
      "Back to the cabin",
    );
    const next = plan("Harbor Inn", SAT, { category: "lodging" });
    expect(title("Head over to our hotel", SAT, [stay, next])).toBe(
      "Travel to our hotel",
    );
  });
});
