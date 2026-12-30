import { describe, expect, it } from "vitest";
import {
  guessActivityCategory,
  parseQuickActivity,
  timeInName,
} from "./quick-add";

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
    expect(parseQuickActivity("Dinner at 7 with Sam")).toMatchObject({
      title: "Dinner with Sam",
      start_time: "19:00",
    });
    expect(parseQuickActivity("Lunch at 12 at the lodge")).toMatchObject({
      title: "Lunch at the lodge",
      start_time: "12:00",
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
    expect(times("Party 10pm-1am")).toEqual(["Party", "22:00", "01:00"]);
    expect(times("Drive Route 9-3")).toEqual(["Drive Route 9-3", null, null]);
  });
});

describe("places to stay and things to do there", () => {
  it("takes a lodge or resort named on its own as a stay", () => {
    expect(guessActivityCategory("Field Guide Lodge")).toBe("lodging");
    expect(guessActivityCategory("Check in at Field Guide Lodge")).toBe(
      "lodging",
    );
    expect(guessActivityCategory("Topnotch Resort")).toBe("lodging");
  });

  it("does not turn a day at the resort into a stay", () => {
    expect(guessActivityCategory("Ski at Stowe Mountain Resort")).toBe(
      "activity",
    );
    expect(guessActivityCategory("Ski resort day")).toBe("activity");
    expect(guessActivityCategory("Sledding by the cabin")).toBe("activity");
    expect(guessActivityCategory("Shuttle to the lodge")).toBe("travel");
    expect(guessActivityCategory("Drinks at the lodge")).toBe("food");
  });

  it("files waking up, getting ready and sleeping as downtime", () => {
    for (const title of ["Wake up", "Getting ready", "Shower", "Bedtime"]) {
      expect(guessActivityCategory(title), title).toBe("downtime");
    }
  });
});

describe("how a plan is reached", () => {
  it("lifts the way of getting there out of the line", () => {
    expect(parseQuickActivity("Ski at Stowe 9am by shuttle")).toMatchObject({
      title: "Ski at Stowe",
      start_time: "09:00",
      travel_mode: "shuttle",
      category: "activity",
    });
    expect(
      parseQuickActivity("Dinner at Harrison's 7:30 by taxi"),
    ).toMatchObject({
      title: "Dinner at Harrison's",
      start_time: "19:30",
      travel_mode: "ride",
    });
    expect(parseQuickActivity("Covered bridge on foot")?.travel_mode).toBe(
      "walk",
    );
  });

  it("leaves a journey itself alone", () => {
    expect(parseQuickActivity("Train to Waterbury 9:15am")).toMatchObject({
      title: "Train to Waterbury",
      category: "travel",
      travel_mode: null,
    });
    expect(parseQuickActivity("Dinner by 7pm")).toMatchObject({
      title: "Dinner",
      start_time: "19:00",
      travel_mode: null,
    });
  });
});

describe("timeInName", () => {
  it("lifts a typed time out of a plan's name", () => {
    expect(timeInName("Museum 2pm")).toEqual({
      title: "Museum",
      start_time: "14:00",
      end_time: null,
    });
    expect(timeInName("Skiing 9am-3pm")).toEqual({
      title: "Skiing",
      start_time: "09:00",
      end_time: "15:00",
    });
  });

  it("leaves a name alone when it has no time, or is only a time", () => {
    expect(timeInName("Museum of Modern Art")).toBeNull();
    expect(timeInName("Studio 54")).toBeNull();
    expect(timeInName("Dinner for 6")).toBeNull();
    expect(timeInName("Room 7 at the lodge")).toBeNull();
    expect(timeInName("2pm")).toBeNull();
  });
});
