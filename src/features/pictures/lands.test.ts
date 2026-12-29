import { describe, expect, it } from "vitest";
import type { Activity, Stop } from "@/lib/database.types";
import { landOn, landsOf, sceneOfPlan, sceneOfWhole } from "./lands";

const trip = {
  name: "Eight days away",
  start_date: "2027-06-12",
  end_date: "2027-06-19",
  scenery: null as string | null,
};

const stop = (
  place: string,
  arrive_on: string,
  scenery: string | null = null,
) => ({ id: place, place, arrive_on, scenery, created_at: "1" }) as Stop;

const plan = (title: string, day: string, more: Partial<Activity> = {}) =>
  ({
    title,
    day,
    location: null,
    status: "planned",
    category: "activity",
    ...more,
  }) as Activity;

const scenes = (from: Partial<Parameters<typeof landsOf>[0]>) =>
  landsOf({ trip, stops: [], plans: [], ...from }).map(({ scene }) => scene);

describe("which scenery a trip lies in", () => {
  it("is one land without stops, read from its name and plans", () => {
    const [land, ...others] = landsOf({
      trip,
      stops: [],
      plans: [plan("Surf lesson", "2027-06-13")],
    });
    expect(others).toEqual([]);
    expect(land).toMatchObject({
      stop: null,
      scene: "beach",
      picked: false,
      because: ["Surf lesson"],
      from: "2027-06-12",
      to: "2027-06-19",
    });
  });

  it("names a plan as the reason, and an address only without one", () => {
    const because = (...plans: Activity[]) =>
      landsOf({ trip, stops: [], plans })[0].because;
    const dinner = plan("Dinner", "2027-06-13", { location: "12 Beach Road" });
    expect(because(dinner)).toEqual(["12 Beach Road"]);
    expect(because(dinner, plan("Surf lesson", "2027-06-14"))).toEqual([
      "Surf lesson",
    ]);
  });

  it("keeps a city a city, whatever is planned there", () => {
    const stops = [stop("Seattle", "2027-06-12"), stop("Rome", "2027-06-15")];
    const plans = [plan("Kayak on the lake", "2027-06-13")];
    expect(scenes({ stops, plans })).toEqual(["harbor-city", "old-town"]);
  });

  it("puts snow on a city only when its own plans speak of it", () => {
    const january = {
      ...trip,
      start_date: "2027-01-12",
      end_date: "2027-01-19",
    };
    const stops = [
      stop("New York", "2027-01-12"),
      stop("Boston", "2027-01-15"),
    ];
    const plans = [plan("Ice skating", "2027-01-13")];
    expect(scenes({ trip: january, stops, plans })).toEqual([
      "snowy-city",
      "brownstones",
    ]);
  });

  it("asks the way there, then the trip's name, about an unknown place", () => {
    const stops = [
      stop("Little Hope", "2027-06-12"),
      stop("Rome", "2027-06-15"),
    ];
    const drive = plan("Drive over the mountains", "2027-06-12", {
      category: "travel",
    });
    expect(scenes({ stops, plans: [drive] })[0]).toBe("mountains");
    expect(scenes({ stops, trip: { ...trip, name: "Desert week" } })[0]).toBe(
      "desert",
    );
    expect(scenes({ stops })[0]).toBe("countryside");
  });

  it("lets a pick by hand win, for a place and for the whole trip", () => {
    const stops = [
      stop("Seattle", "2027-06-12", "lake"),
      stop("Rome", "2027-06-15"),
    ];
    expect(scenes({ stops })).toEqual(["lake", "old-town"]);
    const beach = { ...trip, scenery: "beach" };
    expect(scenes({ stops, trip: beach })).toEqual(["lake", "beach"]);
    expect(scenes({ trip: beach })).toEqual(["beach"]);
  });

  it("goes back to picking by itself for a scenery we no longer have", () => {
    expect(scenes({ trip: { ...trip, scenery: "moon" } })).toEqual([
      "countryside",
    ]);
  });
});

describe("the land of a day", () => {
  const lands = [
    { to: "2027-06-14", name: "Seattle" },
    { to: "2027-06-19", name: "Rome" },
  ];
  it("is the place they are in, and the nearest one outside the trip", () => {
    const nameOn = (day: string | null) => landOn(lands, day).name;
    expect(nameOn("2027-06-14")).toBe("Seattle");
    expect(nameOn("2027-06-15")).toBe("Rome");
    expect(nameOn("2027-06-01")).toBe("Seattle");
    expect(nameOn("2027-07-01")).toBe("Rome");
    expect(nameOn(null)).toBe("Seattle");
  });
});

describe("one picture for a whole trip", () => {
  it("is the place they are in longest, or the one picked there", () => {
    const whole = (picked: string | null) =>
      sceneOfWhole(
        landsOf({
          trip,
          stops: [
            stop("Seattle", "2027-06-12"),
            stop("Rome", "2027-06-14", picked),
          ],
          plans: [],
        }),
      );
    expect(whole(null)).toBe("old-town");
    expect(whole("lake")).toBe("lake");
  });
});

describe("the scenery of a plan", () => {
  const inRome = (title: string, picked = false) =>
    sceneOfPlan(plan(title, "2027-06-16"), {
      name: "Rome",
      from: "2027-06-15",
      to: "2027-06-19",
      scene: "old-town",
      suits: ["old-town", "city"],
      picked,
    });

  it("is its own when it names one, else that of the place", () => {
    expect(inRome("Beach day")).toBe("beach");
    expect(inRome("Dinner")).toBe("old-town");
    expect(inRome("Museum")).toBe("old-town");
  });

  it("is the one picked by hand, whatever the plan is", () => {
    expect(inRome("Beach day", true)).toBe("old-town");
  });

  it("keeps the snow of the place for a plan that does not speak of it", () => {
    const walk = plan("Walk in the forest", "2027-04-10");
    const april = { name: "Stowe", from: "2027-04-09", to: "2027-04-11" };
    const land = { ...april, suits: [], picked: false };
    expect(sceneOfPlan(walk, { ...land, scene: "snowy-mountains" })).toBe(
      "snowy-forest",
    );
    expect(sceneOfPlan(walk, { ...land, scene: "mountains" })).toBe("forest");
  });
});
