import { describe, expect, it } from "vitest";
import { parseQuickActivity } from "./quick-add";

describe("parseQuickActivity", () => {
  it("reads a time and a kind of plan from one line", () => {
    expect(parseQuickActivity("Dinner 7:30pm")).toMatchObject({
      title: "Dinner",
      category: "food",
      status: "planned",
      start_time: "19:30",
    });
    expect(parseQuickActivity("drive to Stowe 9am")).toMatchObject({
      category: "travel",
      start_time: "09:00",
    });
  });

  it("treats a question mark or 'maybe' as an undecided plan", () => {
    expect(parseQuickActivity("sushi?")).toMatchObject({
      title: "Sushi",
      status: "idea",
      category: "food",
    });
    expect(parseQuickActivity("maybe pizza")).toMatchObject({
      title: "Pizza",
      status: "idea",
      category: "food",
    });
  });

  it("recognizes places to stay and photo spots", () => {
    expect(parseQuickActivity("Check in at the inn 3pm")?.category).toBe(
      "lodging",
    );
    expect(parseQuickActivity("Photos at the covered bridge")?.category).toBe(
      "photo",
    );
  });

  it("needs nothing but a name", () => {
    expect(parseQuickActivity("Skiing")).toMatchObject({
      title: "Skiing",
      category: "activity",
      start_time: null,
    });
    expect(parseQuickActivity("   ")).toBeNull();
  });

  it("reads a time typed without am or pm the way it is meant", () => {
    const time = (text: string) => parseQuickActivity(text)?.start_time;
    expect(time("Dinner 7:30")).toBe("19:30");
    expect(time("Breakfast 7:30")).toBe("07:30");
    expect(time("Lunch 1:15")).toBe("13:15");
    expect(time("Train 19:30")).toBe("19:30");
    expect(time("Train 07:30")).toBe("07:30");
    expect(time("Ski lesson 10:00")).toBe("10:00");
    expect(time("Drinks at 9")).toBe("21:00");
    expect(time("Flight 6:15")).toBe("06:15");
    expect(time("Train 2:40")).toBe("14:40");
  });

  it("reads noon, midnight and a bare hour after at or by", () => {
    expect(parseQuickActivity("Ben & Jerry's tour noon")).toMatchObject({
      title: "Ben & Jerry's tour",
      start_time: "12:00",
    });
    expect(parseQuickActivity("Spa at 4")).toMatchObject({
      title: "Spa",
      start_time: "16:00",
    });
    expect(parseQuickActivity("Checkout by 11")).toMatchObject({
      title: "Checkout",
      start_time: "11:00",
    });
    expect(parseQuickActivity("Dinner at 4 Seasons")).toMatchObject({
      title: "Dinner at 4 Seasons",
      start_time: null,
    });
  });

  it("reads a start and an end", () => {
    const times = (text: string) => {
      const plan = parseQuickActivity(text);
      return [plan?.title, plan?.start_time, plan?.end_time];
    };
    expect(times("Skiing 9am-3pm")).toEqual(["Skiing", "09:00", "15:00"]);
    expect(times("Skiing 9-3pm")).toEqual(["Skiing", "09:00", "15:00"]);
    expect(times("Spa 1-3pm")).toEqual(["Spa", "13:00", "15:00"]);
    expect(times("Skiing 9am to 3")).toEqual(["Skiing", "09:00", "15:00"]);
    expect(times("Dinner 7:30-9:30")).toEqual(["Dinner", "19:30", "21:30"]);
    expect(times("Hike 9:30 - 11")).toEqual(["Hike", "09:30", "11:00"]);
    expect(times("Party 10pm-1am")).toEqual(["Party", "22:00", null]);
    expect(times("Drive Route 9-3")).toEqual(["Drive Route 9-3", null, null]);
  });
});
