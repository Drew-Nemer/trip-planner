import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { sideBySide, whoIn } from "./side-by-side";

const plan = (
  id: string,
  start_time: string | null,
  end_time: string | null = null,
  more: Partial<Activity> = {},
) =>
  ({
    id,
    title: id,
    category: "activity",
    status: "planned",
    start_time,
    end_time,
    ...more,
  }) as Activity;

/** "june-kayaks" is June's, and "all-dinner" is everyone's. */
const goersOf = ({ id }: Pick<Activity, "id">) =>
  id.startsWith("all") ? null : [id.split("-")[0]];
const pairs = (...plans: Activity[]) =>
  [...sideBySide(plans, goersOf)].map(([first, { id }]) => [first, id]);

describe("sideBySide", () => {
  it("puts what two people do in the same hour in one row", () => {
    expect(
      pairs(
        plan("all-lunch", "13:00", "14:00"),
        plan("june-kayaks", "14:30", "17:30"),
        plan("maya-shops", "14:30", "17:00"),
        plan("all-dinner", "19:00", "20:45"),
      ),
    ).toEqual([["june-kayaks", "maya-shops"]]);
    expect(
      pairs(
        plan("maya-hair", "13:00", "14:30"),
        plan("june-game", "13:10", "16:15"),
      ),
    ).toEqual([["maya-hair", "june-game"]]);
  });

  it("leaves plans alone that somebody would have to choose between", () => {
    expect(
      pairs(
        plan("june-kayaks", "14:30", "17:30"),
        plan("june-shops", "14:30", "17:00"),
      ),
    ).toEqual([]);
    expect(
      pairs(plan("june-kayaks", "14:30", "17:30"), plan("all-tea", "15:00")),
    ).toEqual([]);
  });

  it("keeps one below the other when they start hours apart or in turn", () => {
    expect(
      pairs(
        plan("june-fishing", "06:00", "11:00"),
        plan("maya-pottery", "10:00", "12:00"),
      ),
    ).toEqual([]);
    expect(
      pairs(
        plan("june-coffee", "09:00", "09:30"),
        plan("maya-run", "09:30", "10:00"),
      ),
    ).toEqual([]);
  });

  it("takes two at a time, and only plans that happen", () => {
    expect(
      pairs(
        plan("june-surf", "11:00", "13:00"),
        plan("maya-massage", "11:00", "12:00"),
        plan("ana-run", "11:00", "12:00"),
      ),
    ).toEqual([["june-surf", "maya-massage"]]);
    expect(
      pairs(
        plan("june-surf", "11:00", "13:00"),
        plan("maya-massage", "11:00", "12:00", { status: "skipped" }),
      ),
    ).toEqual([]);
    expect(pairs(plan("june-surf", null), plan("maya-run", null))).toEqual([]);
  });

  it("runs a plan that ends after midnight on to the end of the day", () => {
    expect(
      pairs(
        plan("june-party", "23:00", "01:00"),
        plan("maya-film", "23:30", "01:30"),
      ),
    ).toEqual([["june-party", "maya-film"]]);
  });
});

describe("whoIn", () => {
  it("names whoever the plan's own name leaves out", () => {
    expect(whoIn("June: kayaks", ["June"])).toBeNull();
    expect(whoIn("Kayaks", ["June"])).toBe("June");
    expect(whoIn("Kayaks", ["June", "Ana"])).toBe("June and Ana");
  });
});
