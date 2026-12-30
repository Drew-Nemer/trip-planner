import { describe, expect, it } from "vitest";
import {
  alongAt,
  atAlong,
  layRoute,
  nearestAt,
  onRoad,
  pulledTo,
  type RouteDay,
  rowsOf,
  type Sizes,
  stretchOf,
} from "./route";

const phone: Sizes = {
  reach: 150,
  edge: 260,
  gap: 170,
  legGap: 130,
  man: 90,
  view: 120,
  plate: { tall: 58, line: 15, room: 26, most: 128 },
  sign: { day: 60, places: [90, 90], open: 70 },
  shared: false,
};
const computer: Sizes = { ...phone, reach: 560, edge: 700, shared: true };

/** A day with that many plans; a plan in `rides` is a ride. */
const day = (at: number, plans: number, place = 0, rides: number[] = []) =>
  ({
    day: `2027-06-${String(at).padStart(2, "0")}`,
    place,
    stops: Array.from({ length: plans }, (_, index) => ({
      id: `${at}-${index}`,
      rides: rides.includes(index),
      wide: 80,
      long: 80,
      tall: 94,
    })),
  }) satisfies RouteDay;

const kinds = (days: RouteDay[], sizes: Sizes) =>
  rowsOf(days, sizes).map(({ cells }) => cells.map(({ kind }) => kind));

describe("rowsOf", () => {
  it("starts a new row for each day on a phone", () => {
    expect(kinds([day(1, 1), day(2, 2)], phone)).toEqual([
      ["place", "day", "stop"],
      ["day", "stop", "stop"],
    ]);
  });

  it("puts days side by side where there is room", () => {
    expect(kinds([day(1, 1), day(2, 2)], computer)).toEqual([
      ["place", "day", "stop", "day", "stop", "stop"],
    ]);
  });

  it("shares a full day out over rows that are about as full", () => {
    const rows = rowsOf([day(1, 1), day(2, 5)], phone).slice(1);
    expect(rows.map(({ cells }) => cells.length)).toEqual([3, 3]);
  });

  it("never fills a row past the edge", () => {
    for (const sizes of [phone, computer]) {
      for (const { cells } of rowsOf([day(1, 9), day(2, 7)], sizes)) {
        const wide = cells.reduce((sum, { least }) => sum + least, 0);
        expect(wide).toBeLessThanOrEqual(sizes.reach * 2);
      }
    }
  });

  it("keeps room for a plan on an empty day", () => {
    expect(kinds([day(1, 1), day(2, 0)], phone)[1]).toEqual(["day", "open"]);
  });

  it("gives the way to a new place a row of its own", () => {
    // Checks out, takes the train and has dinner at the next place.
    const rows = rowsOf([day(1, 1), day(2, 3, 1, [1])], computer);
    expect(rows.map(({ place, leg }) => [place, leg])).toEqual([
      [0, false],
      [1, true],
      [1, false],
    ]);
    expect(rows[0].cells.map(({ kind }) => kind)).toEqual([
      "place",
      "day",
      "stop",
      "day",
      "stop",
    ]);
    expect(rows[2].cells.map(({ kind }) => kind)).toEqual(["place", "stop"]);
  });

  it("puts up no board for a trip without a place", () => {
    const sizes = { ...phone, sign: { ...phone.sign, places: [0] } };
    expect(kinds([day(1, 1)], sizes)).toEqual([["day", "stop"]]);
  });
});

describe("layRoute", () => {
  const trip = [
    day(1, 2),
    day(2, 4),
    day(3, 0),
    day(4, 3, 1, [1]),
    ...Array.from({ length: 10 }, (_, index) => day(5 + index, 3, 1)),
  ];
  const route = layRoute(trip, phone);

  it("reads like a page, from the top down and from left to right", () => {
    const { cells, rows } = route;
    expect([...rows].sort((a, b) => b - a)).toEqual(rows);
    for (const [index, cell] of cells.entries()) {
      const before = cells[index - 1];
      if (!before) continue;
      const sameRow = Math.abs(before.y - cell.y) < 10;
      if (sameRow) expect(cell.x).toBeGreaterThan(before.x);
      else expect(cell.y).toBeLessThan(before.y);
    }
  });

  it("runs along each row without a gap, out of the picture on both sides", () => {
    expect(route.roads).toHaveLength(route.rows.length);
    for (const road of route.roads) {
      expect(road[0].x).toBe(-phone.edge);
      expect(road.at(-1)?.x).toBeGreaterThan(phone.edge - 10);
      for (const [index, { x, y }] of road.slice(1).entries()) {
        expect(Math.hypot(x - road[index].x, y - road[index].y)).toBeLessThan(
          30,
        );
      }
    }
  });

  it("takes no way from the end of one row to the start of the next", () => {
    const { line, reached, roads } = route;
    const end = roads[0].length - 1;
    expect(line[end + 1].x).toBe(-phone.edge);
    expect(reached[end + 1]).toBe(reached[end]);
  });

  it("passes every plan once, in order", () => {
    const { along } = route;
    expect(along).toHaveLength(trip.flatMap(({ stops }) => stops).length);
    expect([...along].sort((a, b) => a - b)).toEqual(along);
  });

  it("comes past each plan", () => {
    for (const cell of route.cells) {
      if (cell.kind !== "stop") continue;
      const { x, y } = onRoad(route, route.along[cell.stop]);
      expect(Math.abs(x - cell.x)).toBeLessThan(6);
      expect(Math.abs(y - cell.y)).toBeLessThan(6);
    }
  });

  it("stays between the edges of the screen", () => {
    const shown = route.cells.map(({ x, wide }) => Math.abs(x) + wide / 2);
    expect(Math.max(...shown)).toBeLessThanOrEqual(phone.reach + 0.001);
  });

  it("moves a row nearer where a name would cover a roof", () => {
    const days = [day(1, 2), day(2, 2), day(3, 2)];
    const low = layRoute(days, phone);
    const taller = (more: Partial<RouteDay["stops"][number]>) =>
      layRoute(
        days.map((one) => ({
          ...one,
          stops: one.stops.map((stop) => ({ ...stop, tall: 130, ...more })),
        })),
        phone,
      );
    const high = taller({});
    expect(low.rows[1] - low.rows[2]).toBe(phone.gap);
    expect(high.rows[1] - high.rows[2]).toBe(130 + phone.plate.tall);
    // A long name takes a second line.
    const long = taller({ long: 400 });
    expect(long.rows[1] - long.rows[2]).toBe(
      130 + phone.plate.tall + phone.plate.line,
    );
  });

  it("moves a row nearer where a head would cover a name", () => {
    const days = [day(1, 2), day(2, 2), day(3, 2)];
    const rise = (man: number) => {
      const { rows } = layRoute(days, { ...phone, man });
      return rows[1] - rows[2];
    };
    expect(rise(60)).toBe(phone.gap);
    expect(rise(140)).toBe(140 + phone.plate.tall);
  });

  it("begins the next place where the last one ends", () => {
    const [first, second] = route.places;
    expect(first.from).toBe(second.to);
    expect(first.to).toBeGreaterThan(first.from);
  });

  it("finds the way back from a point on the road to a time", () => {
    for (const at of [0, 1.5, 7, 12.25]) {
      const spot = onRoad(route, alongAt(route, at));
      expect(nearestAt(route, spot)).toBeCloseTo(at, 1);
    }
  });

  it("finds the place on it again", () => {
    const route = layRoute([day(1, 3), day(2, 5), day(3, 4)], phone);
    for (const at of [0, 1.5, 7, 11]) {
      expect(atAlong(route, alongAt(route, at))).toBeCloseTo(at, 5);
    }
  });

  it("finds the stretch that is in sight", () => {
    const route = layRoute([day(1, 3), day(2, 5), day(3, 4)], phone);
    const second = route.rows[1];
    const [from, to] = stretchOf(route, second - 20, second + 20);
    const inSight = route.along.filter((far) => far >= from && far <= to);
    expect(inSight.length).toBeGreaterThan(0);
    for (const far of inSight) {
      expect(Math.abs(onRoad(route, far).y - second)).toBeLessThanOrEqual(20);
    }
    const last = route.rows.at(-1) ?? 0;
    const all = stretchOf(route, last, 0);
    expect(all[0]).toBeLessThanOrEqual(route.along[0]);
    expect(all[1]).toBeGreaterThanOrEqual(route.along.at(-1) ?? 0);
  });

  it("goes along with a road that is pulled, to either end", () => {
    const length = 1000;
    // In steps, as a finger does it, from the middle of the trip.
    let [far, from] = [400, 100];
    const pull = (by: number) => {
      far = pulledTo({ far, length }, { from, reach: 300, by });
      from += by;
    };
    pull(50);
    expect(far).toBe(550);
    for (let i = 0; i < 15; i++) pull(10);
    expect(far).toBeCloseTo(length);
    pull(-150);
    expect(far).toBeCloseTo(500);
    pull(-150);
    expect(far).toBeCloseTo(0);
    pull(-20);
    expect(far).toBeCloseTo(0);
  });

  it("has a road, and somewhere to wait, on a trip without plans", () => {
    const empty = layRoute([day(1, 0), day(2, 0)], phone);
    expect(nearestAt(empty, { x: 0, y: 0 })).toBe(0);
    expect(Math.abs(onRoad(empty, alongAt(empty, 0)).x)).toBeLessThan(6);
  });
});
