import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { readDraft } from "./draft";
import { dayOfSide, ofStay } from "./of-stay";

const [FRI, SAT, SUN] = ["2027-03-05", "2027-03-06", "2027-03-07"];
const stay = (title: string, day: string, end_day: string) =>
  ({ title, day, end_day, category: "lodging", status: "booked" }) as Activity;
const pine = stay("Pine Lodge", FRI, SUN);

function about(line: string, stays: Activity[], near = FRI) {
  const around = { days: [FRI, SAT, SUN], near, today: null };
  const found = ofStay(readDraft(line, {}, around), stays);
  return (
    found && [found.stay.title, found.side, dayOfSide(found.stay, found.side)]
  );
}

describe("checking in and out", () => {
  it("is about the stay that is on the trip", () => {
    expect(about("Check in at 3", [pine])).toEqual(["Pine Lodge", "in", FRI]);
    expect(about("Check out at 11", [pine])).toEqual([
      "Pine Lodge",
      "out",
      SUN,
    ]);
    expect(about("Checking out of the hotel Sunday at 11", [pine])).toEqual([
      "Pine Lodge",
      "out",
      SUN,
    ]);
    expect(about("Check in at Pine Lodge at 3", [pine])).toEqual([
      "Pine Lodge",
      "in",
      FRI,
    ]);
  });

  it("goes by the day where there are two of them", () => {
    const stays = [stay("Pine Lodge", FRI, SAT), stay("Harbor Inn", SAT, SUN)];
    expect(about("Check out Saturday at 10", stays)).toEqual([
      "Pine Lodge",
      "out",
      SAT,
    ]);
    expect(about("Check in Saturday at 4", stays)).toEqual([
      "Harbor Inn",
      "in",
      SAT,
    ]);
    expect(about("Check in Sunday at 4", stays)).toBeNull();
  });

  it("is a plan of its own where there is no stay yet", () => {
    expect(about("Check in at 3", [])).toBeNull();
    expect(about("Harbor Inn at 3", [pine])).toBeNull();
    expect(about("Dinner at Pine Lodge at 7", [pine])).toBeNull();
  });
});
