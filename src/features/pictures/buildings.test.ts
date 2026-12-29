import { describe, expect, it } from "vitest";
import { BUILDINGS } from "./building-files";
import { planBuilding } from "./buildings";

type Plan = Parameters<typeof planBuilding>[0];
const at = (
  category: Plan["category"],
  title: string,
  more: Partial<Plan> = {},
) => planBuilding({ category, title, ...more });

describe("planBuilding", () => {
  it("gives every way of travelling a place to stop", () => {
    expect(at("travel", "Flight home")).toBe("airport");
    expect(at("travel", "Airport")).toBe("airport");
    expect(at("travel", "Train to Boston")).toBe("station");
    expect(at("travel", "Penn Station")).toBe("station");
    expect(at("travel", "Bus to town")).toBe("bus-stop");
    expect(at("travel", "Mountain shuttle")).toBe("bus-stop");
    expect(at("travel", "Rental car")).toBe("garage");
    expect(at("travel", "Gas station")).toBe("garage");
    expect(at("travel", "Ferry")).toBe("pier");
    expect(at("travel", "Bike to the lake")).toBe("trail");
  });

  it("goes by how you leave, not by where you are going", () => {
    expect(at("travel", "Drive to the airport")).toBe("garage");
    expect(at("travel", "Shuttle to the airport")).toBe("bus-stop");
  });

  it("tells the places apart", () => {
    expect(at("activity", "Beach")).toBe("beach");
    expect(at("activity", "Park")).toBe("park");
    expect(at("activity", "Art museum")).toBe("museum");
    expect(at("activity", "Gallery")).toBe("museum");
    expect(at("food", "Cocktail bar")).toBe("bar");
    expect(at("food", "Dinner")).toBe("restaurant");
    expect(at("activity", "Dance party")).toBe("dance-hall");
    expect(at("activity", "Night club")).toBe("night-club");
    expect(at("food", "Pâtisserie")).toBe("patisserie");
    expect(at("food", "Café")).toBe("cafe");
    expect(at("food", "Restaurant")).toBe("restaurant");
    expect(at("lodging", "Hotel Vermont")).toBe("hotel");
    expect(at("activity", "Theater")).toBe("theater");
    expect(at("activity", "Shopping")).toBe("shop");
    expect(at("activity", "Spa")).toBe("spa");
    expect(at("activity", "Photo spot")).not.toBe("restaurant");
  });

  it("knows the slopes from the ice", () => {
    expect(at("activity", "Ski lesson")).toBe("ski");
    expect(at("activity", "Gondola up")).toBe("ski");
    expect(at("activity", "Ice skating")).toBe("rink");
    expect(at("activity", "Hike to the falls")).toBe("trail");
  });

  it("gives a plain house to a plan whose kind it does not know", () => {
    expect(at("other", "Meet Sam")).toBe("house");
    expect(at("activity", "Surprise")).toBe("house");
    expect(at("lodging", "Check in")).toBe("house");
  });

  it("gives none to a part of the day that is not a place", () => {
    expect(at("downtime", "Wake up")).toBeNull();
    expect(at("other", "Get ready for the club")).toBeNull();
    expect(at("other", "Pack for the beach")).toBeNull();
    expect(at("downtime", "Rest")).toBeNull();
  });
});

describe("BUILDINGS", () => {
  it("has its door on the front step, near the lower edge", () => {
    for (const { door } of Object.values(BUILDINGS)) {
      expect(door.x).toBeGreaterThan(0.15);
      expect(door.x).toBeLessThan(0.5);
      expect(door.y).toBeGreaterThan(0.9);
      expect(door.y).toBeLessThanOrEqual(1);
    }
  });
});
