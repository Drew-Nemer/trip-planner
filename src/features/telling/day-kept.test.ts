import { describe, expect, it } from "vitest";
import { withDayNamed } from "./day-kept";
import { facts } from "./test-trip";

const [FRI, SAT, SUN] = facts().around.days;
type Said = [said: string, day?: string | null, does?: string, note?: string];

/** The day of each row, after a model that gave these days for these words. */
const daysOf = (text: string, ...told: Said[]) =>
  withDayNamed(
    told.map(([said, day = null, does = "plan", note = null]) => ({
      said,
      may: [{ do: does, what: said, day, lastDay: null, note }],
    })),
    text,
    facts().around,
  ).map(({ may }) => may[0].day);

describe("a day she named", () => {
  it("holds for all that is told after it, when the model left it out", () => {
    const said = "Okay so Sunday aquarium at 10, noodles at 1 and then bowling";
    const plans: Said[] = [["aquarium at 10"], ["noodles at 1"], ["bowling"]];
    expect(daysOf(said, ...plans)).toEqual([SUN, SUN, SUN]);
    // And when the model put them on the day in view instead.
    expect(daysOf(said, ...plans.map(([one]): Said => [one, FRI]))).toEqual([
      SUN,
      SUN,
      SUN,
    ]);
  });

  it("holds only until the next one, and not for what came before", () => {
    expect(
      daysOf(
        "Aquarium at 10. Saturday bowling at 2, noodles at 6. Sunday brunch",
        ["Aquarium at 10"],
        ["bowling at 2"],
        ["noodles at 6"],
        ["Sunday brunch", SUN],
      ),
    ).toEqual([null, SAT, SAT, SUN]);
  });

  it("may come last", () => {
    expect(
      daysOf(
        "aquarium at 10, noodles at 1, all on Sunday",
        ["aquarium at 10"],
        ["noodles at 1"],
      ),
    ).toEqual([SUN, SUN]);
  });

  it("is left alone where the model used it, or it says something else", () => {
    expect(
      daysOf(
        "Sunday aquarium at 10, then bowling",
        ["aquarium at 10", SUN],
        ["bowling"],
      ),
    ).toEqual([SUN, null]);
    expect(
      daysOf("Move bowling to Sunday, noodles at 6", ["noodles at 6"]),
    ).toEqual([null]);
    expect(
      daysOf("Aquarium at 10, open until Sunday", ["Aquarium at 10"]),
    ).toEqual([null]);
    expect(
      daysOf("Aquarium at 10, they are closed Sunday", [
        "Aquarium at 10, they are closed Sunday",
        null,
        "plan",
        "They are closed Sunday",
      ]),
    ).toEqual([null]);
    // Not a day of this trip, and a day only the model can count.
    expect(daysOf("Wednesday aquarium at 10", ["aquarium at 10"])).toEqual([
      null,
    ]);
    expect(
      daysOf(
        "Saturday noodles, the next day bowling",
        ["noodles"],
        ["bowling", SUN],
      ),
    ).toEqual([null, SUN]);
  });

  it("gives its day to plans only", () => {
    expect(
      daysOf(
        "Sunday aquarium at 10, pack the wool socks",
        ["aquarium at 10"],
        ["pack the wool socks", null, "pack"],
      ),
    ).toEqual([SUN, null]);
  });
});
