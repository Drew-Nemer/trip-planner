import { describe, expect, it } from "vitest";
import type { Stop } from "@/lib/database.types";
import { eachDay } from "@/lib/dates";
import { layOutRoute, legOn, longerWords } from "./route";

function stop(place: string, arrive_on: string, created_at = "1"): Stop {
  return { id: place, place, arrive_on, created_at } as Stop;
}

const june = eachDay("2027-06-01", "2027-06-10");
const summary = (stops: Stop[], days = june) =>
  layOutRoute(stops, days).map(
    (leg) => `${leg.stop.place} ${leg.from.slice(8)}-${leg.to.slice(8)}`,
  );

describe("layOutRoute", () => {
  it("gives a trip with one stop every day, whatever the stop's date", () => {
    expect(summary([stop("Stowe", "2027-06-04")])).toEqual(["Stowe 01-10"]);
  });

  it("ends each stop the day before the next one starts", () => {
    const stops = [
      stop("Paris", "2027-06-08"),
      stop("Rome", "2027-06-01"),
      stop("Barcelona", "2027-06-05"),
    ];
    expect(summary(stops)).toEqual([
      "Rome 01-04",
      "Barcelona 05-07",
      "Paris 08-10",
    ]);
  });

  it("puts days before the first arrival with the first stop", () => {
    const stops = [stop("Rome", "2027-06-03"), stop("Paris", "2027-06-08")];
    expect(summary(stops)).toEqual(["Rome 01-07", "Paris 08-10"]);
  });

  it("leaves out a stop that another stop arrives on top of", () => {
    const stops = [
      stop("Rome", "2027-06-01"),
      stop("Naples", "2027-06-05", "1"),
      stop("Capri", "2027-06-05", "2"),
    ];
    expect(summary(stops)).toEqual(["Rome 01-04", "Capri 05-10"]);
  });

  it("has nothing to lay out without stops", () => {
    expect(layOutRoute([], june)).toEqual([]);
  });
});

describe("legOn", () => {
  it("finds the stop a day belongs to", () => {
    const legs = layOutRoute(
      [stop("Rome", "2027-06-01"), stop("Paris", "2027-06-08")],
      june,
    );
    expect(legOn(legs, "2027-06-07")?.stop.place).toBe("Rome");
    expect(legOn(legs, "2027-06-08")?.stop.place).toBe("Paris");
    expect(legOn(legs, "2027-07-01")).toBeUndefined();
  });
});

describe("longerWords", () => {
  const was = { start_date: "2027-06-12", end_date: "2027-06-19" };

  it("says the new last day", () => {
    expect(longerWords({ was, is: { ...was, end_date: "2027-07-04" } })).toBe(
      "Trip now ends Jul 4",
    );
  });

  it("says the new first day", () => {
    expect(longerWords({ was, is: { ...was, start_date: "2027-06-10" } })).toBe(
      "Trip now starts Jun 10",
    );
  });
});
