import { describe, expect, it } from "vitest";
import { landsOf } from "./lands";
import { snowAt } from "./season";

const on = (day: string, last = day) => ({ from: day, to: last });

describe("snow at a place", () => {
  it("lies in deep winter where winters are known for it", () => {
    expect(snowAt(["Stowe, VT"], on("2027-01-01"))).toBe("lies");
    expect(snowAt(["Montréal"], on("2027-02-10"))).toBe("lies");
    expect(snowAt(["Stowe, VT"], on("2026-11-29", "2026-12-02"))).toBe("lies");
  });

  it("could lie elsewhere in the cold half of the year", () => {
    expect(snowAt(["New York"], on("2026-12-30"))).toBe("could");
    expect(snowAt(["Taos, New Mexico"], on("2027-02-10"))).toBe("could");
    expect(snowAt(["Stowe, VT"], on("2027-04-10"))).toBe("could");
  });

  it("is never there in summer, or where it does not snow", () => {
    expect(snowAt(["Stowe, VT"], on("2027-07-04"))).toBe("never");
    expect(snowAt(["Miami"], on("2027-01-01"))).toBe("never");
  });

  it("follows the seasons south of the equator", () => {
    expect(snowAt(["Queenstown, New Zealand"], on("2027-01-10"))).toBe("never");
    expect(snowAt(["Queenstown, New Zealand"], on("2027-07-10"))).toBe("could");
  });
});

describe("the scenery of a season", () => {
  const sceneOn = (name: string, day: string, title = "Ski museum") =>
    landsOf({
      trip: { name, start_date: day, end_date: day, scenery: null },
      stops: [],
      plans: [
        { title, location: null, status: "planned", category: "activity", day },
      ],
    })[0].scene;

  it("draws no snow in summer, whatever a plan is called", () => {
    expect(sceneOn("Stowe", "2027-07-04")).toBe("mountains");
    expect(sceneOn("Stowe", "2027-01-04")).toBe("snowy-mountains");
  });

  it("draws the snow that lies there, though no plan speaks of it", () => {
    expect(sceneOn("Montreal", "2027-01-04", "Dinner")).toBe("snowy-city");
    expect(sceneOn("New York", "2027-01-04", "Dinner")).not.toBe("snowy-city");
  });

  it("goes by the town in an address for a trip without places", () => {
    const [{ scene }] = landsOf({
      trip: {
        name: "New Year",
        start_date: "2027-01-01",
        end_date: "2027-01-03",
        scenery: null,
      },
      stops: [],
      plans: [
        {
          title: "Mountain lodge",
          location: "7 Hill Road, Stowe, VT 05672",
          status: "planned",
          category: "lodging",
        },
      ],
    });
    expect(scene).toBe("snowy-mountains");
  });
});
