import { describe, expect, it } from "vitest";
import {
  itemPictures,
  PLAN_SUBJECTS,
  pickPicture,
  planPictures,
} from "./subjects";

type Plan = Parameters<typeof planPictures>[0];
const first = (
  category: Plan["category"],
  title: string,
  more: Partial<Plan> = {},
) => planPictures({ category, title, ...more })[0];

describe("planPictures", () => {
  it("shows how a journey is made", () => {
    expect(first("travel", "Flight to Burlington")).toBe("plane");
    expect(first("travel", "Amtrak to Waterbury")).toBe("train");
    expect(first("travel", "Mountain shuttle")).toBe("shuttle");
    expect(first("travel", "Greyhound")).toBe("bus");
    expect(first("travel", "Uber to dinner")).toBe("taxi");
    expect(first("travel", "Drive to Stowe")).toBe("car");
    expect(first("travel", "Lake ferry")).toBe("ferry");
    expect(first("travel", "Gondola up")).toBe("gondola");
  });

  it("uses the way of travelling when the name does not say", () => {
    expect(first("travel", "To Stowe", { travel_mode: "train" })).toBe("train");
    expect(first("travel", "To Stowe", { travel_mode: null })).toBe("travel");
  });

  it("tells one kind of stay from another, by its place too", () => {
    expect(first("lodging", "Green Mountain Inn")).toBe("hotel");
    expect(first("lodging", "Trapp Family Lodge")).toBe("cabin");
    expect(first("lodging", "Airbnb")).toBe("house");
    expect(first("lodging", "Check in", { location: "The Inn" })).toBe("hotel");
    expect(first("lodging", "Check in", { location: null })).toBe("stay");
  });

  it("reads a meal from its name, then from its time", () => {
    expect(first("food", "Brunch")).toBe("breakfast");
    expect(first("food", "Coffee")).toBe("coffee");
    expect(first("food", "Dinner", { start_time: "12:00:00" })).toBe("dinner");
    expect(first("food", "Harrison's", { start_time: "09:00:00" })).toBe(
      "breakfast",
    );
    expect(first("food", "Harrison's", { start_time: "13:00:00" })).toBe(
      "lunch",
    );
    expect(first("food", "Harrison's", { start_time: "19:30:00" })).toBe(
      "dinner",
    );
    expect(first("food", "Harrison's")).toBe("meal");
  });

  it("knows the snow and the water apart", () => {
    expect(first("activity", "Ski at Spruce Peak")).toBe("ski");
    expect(first("activity", "Snowboarding lesson")).toBe("snowboard");
    expect(first("activity", "Ice skating")).toBe("skate");
    expect(first("activity", "Snow tubing")).toBe("sled");
    expect(first("activity", "Snowshoe walk")).toBe("snow");
    expect(first("activity", "Beach day")).toBe("beach");
    expect(first("activity", "Pool")).toBe("swim");
    expect(first("activity", "Hike the Pinnacle")).toBe("hike");
  });

  it("covers the parts of a day that are not places", () => {
    expect(first("downtime", "Wake up")).toBe("wake");
    expect(first("downtime", "Lights out")).toBe("sleep");
    expect(first("downtime", "Get ready")).toBe("ready");
    expect(first("other", "Pack the car")).toBe("suitcase");
    expect(first("downtime", "Read by the fire")).toBe("rest");
    expect(first("other", "Something")).toBe("place");
    expect(first("photo", "Covered bridge")).toBe("photo");
  });

  it("ends in the widest subject, so a small set still has an answer", () => {
    expect(planPictures({ category: "activity", title: "Ski" })).toEqual([
      "ski",
      "snow",
      "outing",
    ]);
    expect(
      planPictures({ category: "lodging", title: "A-frame cabin" }),
    ).toEqual(["cabin", "house", "stay"]);
  });
});

describe("itemPictures", () => {
  it("gives the kind, then the category", () => {
    expect(itemPictures("Toothbrush")).toEqual(["teeth", "toiletries"]);
    expect(itemPictures("Phone charger")).toEqual(["chargers", "electronics"]);
  });

  it("does not repeat itself where a category has no kinds", () => {
    expect(itemPictures("Snow boots")).toEqual(["shoes"]);
    expect(itemPictures("Zzyzx")).toEqual(["other"]);
  });

  it("follows a category picked by hand", () => {
    expect(itemPictures("Toothbrush", "gear")).toEqual(["gear"]);
  });
});

describe("pickPicture", () => {
  it("takes the closest picture the set has", () => {
    const set = { snow: "snow.webp", outing: "map.webp" };
    expect(pickPicture(["ski", "snow", "outing"], set)).toBe("snow.webp");
    expect(pickPicture(["meal"], set)).toBeNull();
  });

  it("is not fooled by names every object has", () => {
    expect(pickPicture(["constructor", "toString"], {})).toBeNull();
  });
});

it("lists every subject once, for whoever draws a set", () => {
  expect(new Set(PLAN_SUBJECTS).size).toBe(PLAN_SUBJECTS.length);
  expect(PLAN_SUBJECTS).toContain("ski");
});
