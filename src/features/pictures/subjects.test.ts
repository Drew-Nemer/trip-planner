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
    expect(first("lodging", "Green Mountain Inn")).toBe("inn");
    expect(first("lodging", "Hotel Vermont")).toBe("hotel");
    expect(first("lodging", "Holiday Inn")).toBe("hotel");
    expect(first("lodging", "Trapp Family Lodge")).toBe("cabin");
    expect(first("lodging", "Airbnb")).toBe("house");
    expect(first("lodging", "Check in", { location: "The Inn" })).toBe("inn");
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

  it.each([
    // Drew's list, the way someone would type it, in any category it lands in.
    ["travel", "Train to Boston", "train"],
    ["travel", "Bus to town", "bus"],
    ["travel", "Rental car", "car"],
    ["travel", "Plane home", "plane"],
    ["travel", "Ferry to the island", "ferry"],
    ["travel", "Water taxi", "ferry"],
    ["travel", "Bike to the lake", "bike"],
    ["activity", "Bike the rec path", "bike"],
    ["activity", "Boat tour", "ferry"],
    ["activity", "Beach", "beach"],
    ["downtime", "Lie on the beach", "beach"],
    ["activity", "Central Park", "park"],
    ["activity", "Picnic", "park"],
    ["activity", "Art gallery", "museum"],
    ["activity", "Galleries on Main Street", "museum"],
    ["activity", "Musée d'Orsay", "museum"],
    ["food", "Cocktail bar", "cocktails"],
    ["activity", "Speakeasy", "cocktails"],
    ["food", "Rooftop bar", "cocktails"],
    ["food", "Dinner", "dinner"],
    ["food", "Restaurant", "restaurant"],
    ["activity", "Italian bistro", "restaurant"],
    ["activity", "Dance party", "dance"],
    ["activity", "New Year's Eve party", "dance"],
    ["activity", "Night club", "nightclub"],
    ["activity", "Nightclub", "nightclub"],
    ["food", "The club", "nightclub"],
    ["food", "Pâtisserie", "patisserie"],
    ["activity", "patisserie", "patisserie"],
    ["food", "Patissery", "patisserie"],
    ["food", "Bakery", "patisserie"],
    ["food", "Café", "coffee"],
    ["activity", "Coffee shop", "coffee"],
    ["lodging", "Hotel", "hotel"],
  ] as const)("a %s called %s shows %s", (category, title, subject) => {
    expect(first(category, title)).toBe(subject);
  });

  it("goes by the word that comes first", () => {
    expect(first("food", "Drinks before dinner")).toBe("drinks");
    expect(first("food", "Dinner, then the club")).toBe("dinner");
    expect(first("food", "Dinner at the bistro")).toBe("dinner");
    expect(first("activity", "Cafe in the park")).toBe("coffee");
    expect(first("travel", "Taxi to the ferry")).toBe("taxi");
    expect(first("travel", "Shuttle to the train station")).toBe("shuttle");
    expect(first("activity", "Walk to the patisserie")).toBe("patisserie");
  });

  it("does not take a word for a place it is not", () => {
    expect(first("activity", "Comedy club")).toBe("show");
    expect(first("activity", "Beach club")).toBe("beach");
    expect(first("activity", "Golf club")).toBe("outing");
    expect(first("food", "Club sandwich")).toBe("meal");
    expect(first("food", "Table, party of 4")).toBe("meal");
    expect(first("food", "Sushi bar")).toBe("restaurant");
    expect(first("activity", "Bar Harbor")).toBe("outing");
    expect(first("activity", "Barn visit")).toBe("outing");
    expect(first("other", "Park the car")).toBe("place");
    expect(first("activity", "Acadia National Park")).toBe("outdoors");
    expect(first("activity", "Dance recital")).toBe("show");
    expect(first("activity", "Pool party")).toBe("swim");
  });

  it("does not show the club while getting ready for it", () => {
    expect(first("downtime", "Get ready for the club")).toBe("ready");
    expect(first("downtime", "Pack for the beach")).toBe("suitcase");
    expect(first("travel", "Uber to the night club")).toBe("taxi");
    expect(first("lodging", "Beach hotel")).toBe("hotel");
  });

  it("falls back to the plan's own kind, never to a guess", () => {
    expect(first("food", "Harrison's")).toBe("meal");
    expect(first("lodging", "Field Guide")).toBe("stay");
    expect(first("travel", "To Stowe")).toBe("travel");
    expect(first("activity", "Meet Sam")).toBe("outing");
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
    expect(planPictures({ category: "activity", title: "Night club" })).toEqual(
      ["nightclub", "dance", "outing"],
    );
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
